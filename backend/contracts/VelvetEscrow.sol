// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title VelvetEscrow
/// @notice Simple two-party escrow for VelvetVault classifieds & virtual-time auctions.
/// Buyer deposits ETH into a deal; funds are released to the seller only when BOTH
/// parties confirm. Buyer can be refunded before the seller confirms; seller can refund anytime.
contract VelvetEscrow {
    enum State { Awaiting, Released, Refunded }

    struct Deal {
        address buyer;
        address seller;
        uint256 amount;
        bool buyerConfirmed;
        bool sellerConfirmed;
        State state;
        string ref; // off-chain reference (listing/auction id)
    }

    uint256 public dealCount;
    mapping(uint256 => Deal) public deals;

    event DealCreated(uint256 indexed id, address indexed buyer, address indexed seller, uint256 amount, string ref);
    event Confirmed(uint256 indexed id, address who);
    event Released(uint256 indexed id, address seller, uint256 amount);
    event Refunded(uint256 indexed id, address buyer, uint256 amount);

    function createDeal(address seller, string calldata ref) external payable returns (uint256) {
        require(msg.value > 0, "No funds sent");
        require(seller != address(0) && seller != msg.sender, "Bad seller");
        uint256 id = ++dealCount;
        deals[id] = Deal(msg.sender, seller, msg.value, false, false, State.Awaiting, ref);
        emit DealCreated(id, msg.sender, seller, msg.value, ref);
        return id;
    }

    function confirm(uint256 id) external {
        Deal storage d = deals[id];
        require(d.state == State.Awaiting, "Deal closed");
        if (msg.sender == d.buyer) {
            d.buyerConfirmed = true;
        } else if (msg.sender == d.seller) {
            d.sellerConfirmed = true;
        } else {
            revert("Not a party");
        }
        emit Confirmed(id, msg.sender);
        if (d.buyerConfirmed && d.sellerConfirmed) {
            d.state = State.Released;
            (bool ok, ) = payable(d.seller).call{value: d.amount}("");
            require(ok, "Transfer failed");
            emit Released(id, d.seller, d.amount);
        }
    }

    function refund(uint256 id) external {
        Deal storage d = deals[id];
        require(d.state == State.Awaiting, "Deal closed");
        bool bySeller = msg.sender == d.seller;
        bool byBuyerBeforeSeller = msg.sender == d.buyer && !d.sellerConfirmed;
        require(bySeller || byBuyerBeforeSeller, "Not allowed");
        d.state = State.Refunded;
        (bool ok, ) = payable(d.buyer).call{value: d.amount}("");
        require(ok, "Transfer failed");
        emit Refunded(id, d.buyer, d.amount);
    }

    function getDeal(uint256 id) external view returns (Deal memory) {
        return deals[id];
    }
}
