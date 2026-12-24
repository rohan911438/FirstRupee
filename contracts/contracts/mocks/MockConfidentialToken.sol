// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IConfidentialToken} from "../interfaces/IConfidentialToken.sol";

/// @notice Test-only stand-in for cUSDCMock. Like ERC-7984, a short balance moves zero and does not revert.
contract MockConfidentialToken is IConfidentialToken, ZamaBscConfig {
    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => uint48)) public operatorUntil;

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function mint(address to, uint64 amount) external {
        _set(to, FHE.add(_balances[to], FHE.asEuint64(amount)));
    }

    function setOperator(address operator, uint48 until) external {
        operatorUntil[msg.sender][operator] = until;
    }

    function confidentialTransfer(address to, euint64 amount) external returns (euint64) {
        return _transfer(msg.sender, to, amount);
    }

    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64) {
        require(operatorUntil[from][msg.sender] >= block.timestamp, "not operator");
        return _transfer(from, to, amount);
    }

    function _transfer(address from, address to, euint64 amount) private returns (euint64 moved) {
        require(FHE.isSenderAllowed(amount), "amount not allowed");
        ebool enough = FHE.le(amount, _balances[from]);
        moved = FHE.select(enough, amount, FHE.asEuint64(0));
        _set(from, FHE.sub(_balances[from], moved));
        _set(to, FHE.add(_balances[to], moved));
        FHE.allowThis(moved);
        FHE.allowTransient(moved, msg.sender);
    }

    function _set(address account, euint64 value) private {
        _balances[account] = value;
        FHE.allowThis(value);
        FHE.allow(value, account);
    }
}
