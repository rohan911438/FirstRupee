// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, euint128, externalEuint64, externalEuint128} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IConfidentialToken} from "./interfaces/IConfidentialToken.sol";
import {WarningGuard} from "./WarningGuard.sol";

/// @notice P2P escrow that locks the order amount only if the payer matches and is not warned about.
/// @dev No branch or revert depends on a secret, so blocked and clean orders run the same code.
contract FirstRupeeEscrow is ZamaBscConfig {
    enum State {
        None,
        Opened,
        Accepted,
        Funded,
        Paid,
        Disputed,
        Released,
        Refunded,
        Cancelled,
        Checked
    }

    struct Order {
        address seller;
        address buyer;
        State state;
        uint64 deadline;
        bool reported;
        bool paid;
        euint64 amount;
        euint64 locked;
        euint128 buyerKey;
        euint128 reportable;
        euint64 held;
        uint8 checks;
    }

    uint256 public constant PAY_WINDOW = 1 hours;
    /// @dev A warning needs a real amount at stake (10 tokens, 6 decimals).
    uint64 public constant MIN_REPORTABLE = 10_000_000;
    /// @dev One retry for a typing mistake.
    uint8 public constant MAX_CHECKS = 2;

    IConfidentialToken public immutable token;
    WarningGuard public immutable guard;
    address public immutable arbiter;
    uint256 public orderCount;
    mapping(uint256 => Order) private _orders;

    event StateChanged(uint256 indexed id, State state);
    event Reported(uint256 indexed id, address indexed seller);

    error NotAllowed();
    error WrongState();
    error TooEarly();
    error TooLate();
    error NoChecksLeft();

    constructor(IConfidentialToken token_, WarningGuard guard_, address arbiter_) {
        if (arbiter_ == address(0)) revert NotAllowed();
        token = token_;
        guard = guard_;
        arbiter = arbiter_;
    }

    function getOrder(uint256 id) external view returns (Order memory) {
        return _orders[id];
    }

    function openOrder(address buyer, externalEuint64 encryptedAmount, bytes calldata proof) external returns (uint256 id) {
        if (!guard.isSeller(msg.sender) || buyer == msg.sender || buyer == address(0)) revert NotAllowed();
        euint64 amount = FHE.fromExternal(encryptedAmount, proof);
        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);
        FHE.allow(amount, buyer);

        id = ++orderCount;
        Order storage order = _orders[id];
        order.seller = msg.sender;
        order.buyer = buyer;
        order.amount = amount;
        _move(id, State.Opened);
    }

    /// @notice Buyer commits the fingerprint of the account they will pay from, then sends Rs 1.
    function accept(uint256 id, externalEuint128 encryptedKey, bytes calldata proof) external {
        Order storage order = _orders[id];
        if (msg.sender != order.buyer) revert NotAllowed();
        if (order.state != State.Opened) revert WrongState();
        order.buyerKey = FHE.fromExternal(encryptedKey, proof);
        FHE.allowThis(order.buyerKey);
        _move(id, State.Accepted);
    }

    /// @notice Seller enters what the bank alert showed. Locks the full amount or zero.
    function fund(uint256 id, externalEuint128 encryptedSeen, bytes calldata proof) external {
        Order storage order = _orders[id];
        // A removed seller loses access to the warning list, including through orders opened earlier.
        if (msg.sender != order.seller || !guard.isSeller(msg.sender)) revert NotAllowed();
        if (order.state != State.Accepted) revert WrongState();
        // State first: the token and guard calls below are external.
        order.deadline = uint64(block.timestamp + PAY_WINDOW);
        _move(id, State.Funded);

        euint128 seen = FHE.fromExternal(encryptedSeen, proof);
        ebool matched = FHE.eq(order.buyerKey, seen);
        euint64 gated = FHE.select(matched, order.amount, FHE.asEuint64(0));

        FHE.allowTransient(seen, address(guard));
        FHE.allowTransient(gated, address(guard));
        euint64 allowed = guard.screen(order.seller, seen, gated);

        FHE.allowTransient(allowed, address(token));
        euint64 locked = token.confidentialTransferFrom(order.seller, address(this), allowed);
        order.locked = locked;
        order.held = locked;
        FHE.allowThis(locked);
        FHE.allow(locked, order.seller);
        FHE.allow(locked, order.buyer);

        // Only a fingerprint that matched, with real money locked, can later be reported.
        ebool staked = FHE.and(matched, FHE.ge(locked, MIN_REPORTABLE));
        order.reportable = FHE.select(staked, seen, FHE.asEuint128(0));
        FHE.allowThis(order.reportable);
    }

    function markPaid(uint256 id) external {
        Order storage order = _orders[id];
        if (msg.sender != order.buyer) revert NotAllowed();
        if (order.state != State.Funded) revert WrongState();
        if (block.timestamp > order.deadline) revert TooLate();
        order.paid = true;
        _move(id, State.Paid);
    }

    /// @notice Seller enters who the bank showed for the full payment. The same payer as the Rs 1 releases the tokens;
    /// anyone else leaves them held here. The chain shows `Checked` either way, and `held` tells the two parties which.
    /// @dev Never refunds on a mismatch: a seller could then keep the rupees, type a wrong payer and take the tokens back.
    function release(uint256 id, externalEuint128 encryptedPayer, bytes calldata proof) external {
        Order storage order = _orders[id];
        if (msg.sender != order.seller) revert NotAllowed();
        State state = order.state;
        if (state != State.Funded && state != State.Paid && state != State.Checked) revert WrongState();
        if (order.checks == MAX_CHECKS) revert NoChecksLeft();
        order.checks++;
        // Releasing confirms the rupees arrived, so the seller can still report a buyer who never marked paid.
        order.paid = true;
        _move(id, State.Checked);

        ebool same = FHE.eq(order.buyerKey, FHE.fromExternal(encryptedPayer, proof));
        euint64 payout = FHE.select(same, order.held, FHE.asEuint64(0));
        euint64 held = FHE.sub(order.held, payout);
        order.held = held;
        FHE.allowThis(held);
        FHE.allow(held, order.seller);
        FHE.allow(held, order.buyer);

        FHE.allowTransient(payout, address(token));
        token.confidentialTransfer(order.buyer, payout);
    }

    /// @notice Seller pays out held tokens despite the check, for example after agreeing to a different account.
    function releaseAnyway(uint256 id) external {
        Order storage order = _orders[id];
        if (msg.sender != order.seller) revert NotAllowed();
        if (order.state != State.Checked && order.state != State.Disputed) revert WrongState();
        _settle(id, order.buyer, State.Released);
    }

    /// @notice Buyer gives up their claim, so the tokens go back to the seller.
    function concede(uint256 id) external {
        Order storage order = _orders[id];
        if (msg.sender != order.buyer) revert NotAllowed();
        State state = order.state;
        if (state != State.Funded && state != State.Paid && state != State.Disputed && state != State.Checked) revert WrongState();
        _settle(id, order.seller, State.Refunded);
    }

    function cancel(uint256 id) external {
        Order storage order = _orders[id];
        if (msg.sender != order.seller && msg.sender != order.buyer) revert NotAllowed();
        if (order.state != State.Opened && order.state != State.Accepted) revert WrongState();
        _move(id, State.Cancelled);
    }

    /// @notice Returns the tokens to the seller if the buyer never marked the order paid.
    function expire(uint256 id) external {
        Order storage order = _orders[id];
        if (order.state != State.Funded) revert WrongState();
        if (block.timestamp <= order.deadline) revert TooEarly();
        _settle(id, order.seller, State.Refunded);
    }

    function dispute(uint256 id) external {
        Order storage order = _orders[id];
        if (msg.sender != order.seller && msg.sender != order.buyer) revert NotAllowed();
        if (order.state != State.Paid && order.state != State.Checked) revert WrongState();
        _move(id, State.Disputed);
    }

    function resolve(uint256 id, bool toBuyer) external {
        Order storage order = _orders[id];
        if (msg.sender != arbiter) revert NotAllowed();
        if (order.state != State.Disputed) revert WrongState();
        if (toBuyer) _settle(id, order.buyer, State.Released);
        else _settle(id, order.seller, State.Refunded);
    }

    /// @notice Seller warns others about the payer of one of their own funded orders.
    function report(uint256 id) external {
        Order storage order = _orders[id];
        if (msg.sender != order.seller) revert NotAllowed();
        if (!order.paid || order.reported) revert WrongState();
        order.reported = true;
        FHE.allowTransient(order.reportable, address(guard));
        guard.record(msg.sender, order.reportable);
        emit Reported(id, msg.sender);
    }

    function _settle(uint256 id, address to, State state) private {
        euint64 held = _orders[id].held;
        _move(id, state);
        FHE.allowTransient(held, address(token));
        token.confidentialTransfer(to, held);
    }

    function _move(uint256 id, State state) private {
        _orders[id].state = state;
        emit StateChanged(id, state);
    }
}
