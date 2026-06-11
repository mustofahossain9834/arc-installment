// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
contract ArcInstallment {
    struct Plan { address provider; string name; uint256 price; uint256 periodDays; uint256 subs; }
    Plan[] public plans;
    mapping(uint256 => mapping(address => uint256)) public expiry;
    mapping(address => uint256[]) private provMap;
    event PlanCreated(uint256 indexed id, address indexed provider, uint256 price);
    event Subscribed(uint256 indexed id, address indexed user, uint256 until);
    function createPlan(string calldata name, uint256 price, uint256 periodDays) external returns (uint256 id) {
        require(price > 0 && periodDays > 0, "bad");
        id = plans.length; plans.push(Plan(msg.sender, name, price, periodDays, 0));
        provMap[msg.sender].push(id); emit PlanCreated(id, msg.sender, price);
    }
    function subscribe(uint256 id) external payable {
        Plan storage p = plans[id]; require(msg.value == p.price, "price");
        uint256 base = expiry[id][msg.sender]; if (base < block.timestamp) base = block.timestamp;
        expiry[id][msg.sender] = base + p.periodDays * 1 days; p.subs++;
        (bool ok,) = payable(p.provider).call{value: msg.value}(""); require(ok, "fail");
        emit Subscribed(id, msg.sender, expiry[id][msg.sender]);
    }
    function get(uint256 id) external view returns (Plan memory) { return plans[id]; }
    function expiryOf(uint256 id, address u) external view returns (uint256) { return expiry[id][u]; }
    function getProvider(address u) external view returns (uint256[] memory) { return provMap[u]; }
    function total() external view returns (uint256) { return plans.length; }
}
