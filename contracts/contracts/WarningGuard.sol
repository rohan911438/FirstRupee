// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, euint64, euint128} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice Encrypted warnings about payer fingerprints, written by allowlisted sellers.
/// @dev Never returns a yes/no: it returns the amount, or encrypted zero. Only the one escrow may call it,
/// and that address is set once, so the admin cannot later add a contract that reads the list.
/// A warning counts only after the admin has reviewed the seller's evidence, so two sellers cannot frame a payer alone.
contract WarningGuard is ZamaBscConfig {
    uint256 public constant MAX_REPORTERS = 5;
    uint256 public constant MAX_ENTRIES = 10;
    uint256 public constant LIFETIME = 90 days;
    /// @notice An unreviewed warning lapses after this long and never counts.
    uint256 public constant REVIEW_WINDOW = 14 days;
    uint8 public constant THRESHOLD = 2;
    /// @notice Checks per seller per UTC day, which slows anyone using orders to search the list.
    uint256 public constant DAILY_CHECKS = 10;

    struct Entry {
        euint128 subject;
        uint64 expiresAt;
        uint64 id;
        bool confirmed;
    }

    address public immutable admin;
    address[] public reporters;
    mapping(address => bool) public isReporter;
    address public escrow;
    /// @notice True only on a demo deployment, where any wallet may sell. Who may warn is always admin-curated.
    bool public immutable openSelling;
    mapping(address => bool) public isSeller;
    mapping(address => bool) public banned;
    uint64 private _lastId;
    mapping(address => Entry[]) private _entries;
    /// @notice Admin override of DAILY_CHECKS for one seller, such as the demo bot. Zero means the default.
    mapping(address => uint256) public checkLimit;
    mapping(address => mapping(uint256 => uint256)) private _checks;

    event SellerJoined(address indexed seller);
    event ReporterAdded(address indexed reporter);
    event ReporterRemoved(address indexed reporter);
    event EscrowSet(address indexed escrow);
    event Recorded(address indexed reporter, uint64 id);
    event Confirmed(address indexed reporter, uint64 id);
    event Revoked(address indexed reporter, uint64 id);
    event CheckLimitSet(address indexed seller, uint256 limit);

    error NotAdmin();
    error NotConsumer();
    error NotAllowed();
    error ReporterLimit();
    error EntryLimit();
    error UnknownReporter();
    error EscrowAlreadySet();
    error UnknownEntry();
    error DailyLimit();

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    modifier onlyConsumer() {
        if (msg.sender != escrow) revert NotConsumer();
        _;
    }

    constructor(bool openSelling_) {
        admin = msg.sender;
        openSelling = openSelling_;
    }

    /// @notice Lets a wallet sell on an open deployment. It gains no say over other sellers' orders.
    function join() external {
        if (!openSelling || banned[msg.sender]) revert NotAllowed();
        isSeller[msg.sender] = true;
        emit SellerJoined(msg.sender);
    }

    function addReporter(address reporter) external onlyAdmin {
        if (isReporter[reporter] || reporters.length == MAX_REPORTERS) revert ReporterLimit();
        isReporter[reporter] = true;
        isSeller[reporter] = true;
        banned[reporter] = false;
        reporters.push(reporter);
        emit ReporterAdded(reporter);
    }

    function setEscrow(address escrow_) external onlyAdmin {
        if (escrow != address(0) || escrow_ == address(0)) revert EscrowAlreadySet();
        escrow = escrow_;
        emit EscrowSet(escrow_);
    }

    /// @notice Removes a seller and every warning they wrote, freeing the slot.
    function removeReporter(address reporter) external onlyAdmin {
        if (!isReporter[reporter]) revert UnknownReporter();
        isReporter[reporter] = false;
        isSeller[reporter] = false;
        banned[reporter] = true;
        delete _entries[reporter];
        for (uint256 i = 0; i < reporters.length; i++) {
            if (reporters[i] == reporter) {
                reporters[i] = reporters[reporters.length - 1];
                reporters.pop();
                break;
            }
        }
        emit ReporterRemoved(reporter);
    }

    function setCheckLimit(address seller, uint256 limit) external onlyAdmin {
        checkLimit[seller] = limit;
        emit CheckLimitSet(seller, limit);
    }

    /// @notice What the chain already shows about a reporter's warnings. The subjects stay encrypted.
    function entriesOf(address reporter) external view returns (Entry[] memory) {
        return _entries[reporter];
    }

    function entryCount(address reporter) external view returns (uint256) {
        return _entries[reporter].length;
    }

    /// @notice Stores a warning for review. It does not count until confirmed. An encrypted zero is a harmless placeholder that matches no payer.
    /// @dev Any seller may write; `screen` reads only admitted reporters, so others count for nothing.
    function record(address reporter, euint128 subject) external onlyConsumer {
        if (!isSeller[reporter]) revert UnknownReporter();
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

        uint64 id = ++_lastId;
        Entry memory entry = Entry(subject, uint64(block.timestamp + REVIEW_WINDOW), id, false);
        if (index == list.length) list.push(entry);
        else list[index] = entry;
        FHE.allowThis(subject);
        emit Recorded(reporter, id);
    }

    /// @notice The admin accepts a warning after seeing the seller's evidence. Its 90 days start now.
    function confirm(address reporter, uint64 id) external onlyAdmin {
        Entry[] storage list = _entries[reporter];
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i].id == id && !list[i].confirmed && list[i].expiresAt > block.timestamp) {
                list[i].confirmed = true;
                list[i].expiresAt = uint64(block.timestamp + LIFETIME);
                emit Confirmed(reporter, id);
                return;
            }
        }
        revert UnknownEntry();
    }

    /// @notice Revokes by the id in the `Recorded` event, so a reused slot cannot be hit by mistake.
    function revoke(address reporter, uint64 id) external {
        if (msg.sender != admin && msg.sender != reporter) revert NotAllowed();
        Entry[] storage list = _entries[reporter];
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i].id == id) {
                list[i].expiresAt = 0;
                emit Revoked(reporter, id);
                return;
            }
        }
        revert UnknownEntry();
    }

    /// @notice Returns `amount`, or encrypted zero if two or more other sellers warned about `subject`.
    function screen(address beneficiary, euint128 subject, euint64 amount) external onlyConsumer returns (euint64 allowed) {
        if (!FHE.isSenderAllowed(subject) || !FHE.isSenderAllowed(amount)) revert NotAllowed();
        uint256 limit = checkLimit[beneficiary] == 0 ? DAILY_CHECKS : checkLimit[beneficiary];
        if (++_checks[beneficiary][block.timestamp / 1 days] > limit) revert DailyLimit();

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
            if (_counts(list[i])) count++;
        }
        live = new euint128[](count);
        uint256 next;
        for (uint256 i = 0; i < list.length; i++) {
            if (_counts(list[i])) live[next++] = list[i].subject;
        }
    }

    function _counts(Entry storage entry) private view returns (bool) {
        return entry.confirmed && entry.expiresAt > block.timestamp;
    }
}
