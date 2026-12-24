// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, euint64, euint128} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice Encrypted warnings about payer fingerprints, written by allowlisted sellers.
/// @dev Never returns a yes/no: it returns the amount, or encrypted zero. Only approved escrows may call it.
contract WarningGuard is ZamaBscConfig {
    uint256 public constant MAX_REPORTERS = 5;
    uint256 public constant MAX_ENTRIES = 10;
    uint256 public constant LIFETIME = 90 days;
    uint8 public constant THRESHOLD = 2;

    struct Entry {
        euint128 subject;
        uint64 expiresAt;
    }

    address public immutable admin;
    address[] public reporters;
    mapping(address => bool) public isReporter;
    mapping(address => bool) public isConsumer;
    mapping(address => Entry[]) private _entries;

    event ReporterAdded(address indexed reporter);
    event ConsumerSet(address indexed consumer, bool approved);
    event Recorded(address indexed reporter, uint256 index);
    event Revoked(address indexed reporter, uint256 index);

    error NotAdmin();
    error NotConsumer();
    error NotAllowed();
    error ReporterLimit();
    error EntryLimit();
    error UnknownReporter();

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    modifier onlyConsumer() {
        if (!isConsumer[msg.sender]) revert NotConsumer();
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    function addReporter(address reporter) external onlyAdmin {
        if (isReporter[reporter] || reporters.length == MAX_REPORTERS) revert ReporterLimit();
        isReporter[reporter] = true;
        reporters.push(reporter);
        emit ReporterAdded(reporter);
    }

    function setConsumer(address consumer, bool approved) external onlyAdmin {
        isConsumer[consumer] = approved;
        emit ConsumerSet(consumer, approved);
    }

    function entryCount(address reporter) external view returns (uint256) {
        return _entries[reporter].length;
    }

    /// @notice Stores a warning. An encrypted zero is a harmless placeholder that matches no payer.
    function record(address reporter, euint128 subject) external onlyConsumer {
        if (!isReporter[reporter]) revert UnknownReporter();
        if (!FHE.isSenderAllowed(subject)) revert NotAllowed();

        Entry[] storage list = _entries[reporter];
        uint256 index = list.length;
        // Reuse an expired slot before growing the list.
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i].expiresAt <= block.timestamp) {
                index = i;
                break;
            }
        }
        if (index == MAX_ENTRIES) revert EntryLimit();

        Entry memory entry = Entry(subject, uint64(block.timestamp + LIFETIME));
        if (index == list.length) list.push(entry);
        else list[index] = entry;
        FHE.allowThis(subject);
        emit Recorded(reporter, index);
    }

    function revoke(address reporter, uint256 index) external {
        if (msg.sender != admin && msg.sender != reporter) revert NotAllowed();
        _entries[reporter][index].expiresAt = 0;
        emit Revoked(reporter, index);
    }

    /// @notice Returns `amount`, or encrypted zero if two or more other sellers warned about `subject`.
    function screen(address beneficiary, euint128 subject, euint64 amount) external onlyConsumer returns (euint64 allowed) {
        if (!FHE.isSenderAllowed(subject) || !FHE.isSenderAllowed(amount)) revert NotAllowed();

        euint8 count = FHE.asEuint8(0);
        for (uint256 r = 0; r < reporters.length; r++) {
            if (reporters[r] == beneficiary) continue;
            euint128[] memory live = _live(reporters[r]);
            if (live.length == 0) continue;
            ebool hit = FHE.isIn(subject, live);
            count = FHE.add(count, FHE.asEuint8(hit));
        }

        allowed = FHE.select(FHE.ge(count, THRESHOLD), FHE.asEuint64(0), amount);
        FHE.allowTransient(allowed, msg.sender);
    }

    function _live(address reporter) private view returns (euint128[] memory live) {
        Entry[] storage list = _entries[reporter];
        uint256 count;
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i].expiresAt > block.timestamp) count++;
        }
        live = new euint128[](count);
        uint256 next;
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i].expiresAt > block.timestamp) live[next++] = list[i].subject;
        }
    }
}
