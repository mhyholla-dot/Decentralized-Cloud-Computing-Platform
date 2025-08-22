# 🌐 Decentralized Cloud Computing Platform

Welcome to a revolutionary decentralized cloud computing platform built on the Stacks blockchain! This project empowers users to rent computing and storage resources from a peer-to-peer network, ensuring privacy, scalability, and cost efficiency. By leveraging Clarity smart contracts, tokenized incentives, and DAO governance, we eliminate reliance on centralized providers like AWS.

## ✨ Features

🔗 **Decentralized Resource Marketplace**: Users can offer or rent computing power and storage via a P2P network.  
💰 **Tokenized Incentives**: Node providers earn STX tokens for contributing resources, incentivized through smart contracts.  
🔒 **Secure Data Storage**: Encrypted data shards are distributed across nodes, ensuring privacy and redundancy.  
⚖️ **DAO Governance**: A decentralized autonomous organization manages network rules and upgrades.  
⏱ **Low-Latency Task Allocation**: Smart contracts match tasks to the nearest or most efficient nodes.  
📊 **Transparent Billing**: Usage-based pricing is handled transparently on-chain.  
🛡️ **Reputation System**: Nodes and users are rated to ensure trust and reliability.  

## 🛠 How It Works

### For Resource Providers (Nodes)
1. Register as a node provider by staking STX tokens and specifying available compute/storage resources.
2. Smart contracts verify node uptime and performance.
3. Earn STX tokens for completed tasks based on resource usage.
4. Participate in DAO governance to vote on network policies.

### For Users (Clients)
1. Submit computing or storage tasks with requirements (e.g., CPU, storage size, duration).
2. Smart contracts match tasks to optimal nodes based on proximity, cost, and reputation.
3. Pay with STX tokens via transparent, usage-based billing.
4. Verify task completion and data integrity through the blockchain.

### For Governance
1. DAO members (STX token holders) propose and vote on network upgrades or policies.
2. Smart contracts execute approved proposals, ensuring trustless governance.

## 📜 Smart Contracts

This project uses 8 Clarity smart contracts to manage the decentralized cloud platform:

1. **NodeRegistry.clar**: Registers node providers, tracks their staked STX, and verifies resource availability.
2. **TaskManager.clar**: Handles task submission, matching tasks to nodes based on requirements and proximity.
3. **StorageManager.clar**: Manages secure data sharding, encryption, and distribution across nodes.
4. **BillingContract.clar**: Calculates and processes payments for resource usage in STX tokens.
5. **ReputationSystem.clar**: Tracks node and user reputation based on task completion and disputes.
6. **TokenIncentive.clar**: Distributes STX rewards to node providers for contributing resources.
7. **DAOGovernance.clar**: Facilitates proposal creation, voting, and execution for network governance.
8. **DisputeResolution.clar**: Resolves disputes between users and nodes, with slashing mechanisms for malicious actors.

### Example Workflow
- A user submits a task (e.g., "1 GB storage for 30 days") via `TaskManager`.
- `TaskManager` queries `NodeRegistry` to find nodes with sufficient storage and high reputation.
- `StorageManager` shards and encrypts the data, distributing it to selected nodes.
- `BillingContract` calculates the cost and transfers STX from the user to the node provider.
- `ReputationSystem` updates ratings based on successful task completion.
- If a dispute arises, `DisputeResolution` mediates, potentially slashing a node's staked STX.
- DAO members propose a fee adjustment via `DAOGovernance`, and token holders vote to approve it.

## 🚀 Getting Started

### Prerequisites
- Stacks blockchain wallet (e.g., Hiro Wallet)
- STX tokens for staking and payments
- Clarity development environment (e.g., Clarinet)

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/your-repo/Decentralized-Cloud-Computing-Platform
   ```
2. Install dependencies:
   ```bash
   cd decentralized-cloud
   npm install
   ```
3. Deploy smart contracts using Clarinet:
   ```bash
   clarinet deploy
   ```

### Usage
- **Node Providers**: Call `register-node` in `NodeRegistry.clar` with your resource specs and staked STX.
- **Users**: Submit tasks via `submit-task` in `TaskManager.clar` with task details and payment.
- **DAO Members**: Propose changes via `propose` in `DAOGovernance.clar` and vote with your STX tokens.

## 🛡️ Security Features
- **Encrypted Data**: All data is sharded and encrypted before distribution.
- **Staking and Slashing**: Nodes stake STX to participate, with penalties for downtime or malicious behavior.
- **Immutable Records**: Task and payment history is stored on the Stacks blockchain for transparency.
- **Decentralized Governance**: DAO ensures no single entity controls the network.

## 🌟 Why This Matters
Centralized cloud providers face scalability bottlenecks, privacy concerns, and single points of failure. This platform leverages Web3 principles to create a trustless, scalable, and privacy-focused alternative. With the edge computing market projected to reach $43.4 billion by 2027, this project taps into a growing need for decentralized solutions.

