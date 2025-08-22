import { describe, expect, it, vi, beforeEach } from "vitest";

// Interfaces for type safety
interface ClarityResponse<T> {
  ok: boolean;
  value: T | number; // number for error codes
}

interface NodeRecord {
  stake: number;
  compute: number;
  storage: number;
  reputation: number;
  status: string;
  lastUpdated: number;
}

interface AdminRecord {
  active: boolean;
}

interface ContractState {
  nodes: Map<string, NodeRecord>;
  admins: Map<string, AdminRecord>;
  minStake: number;
  contractPaused: boolean;
  nodeCount: number;
  contractOwner: string;
}

// Mock contract implementation
class NodeRegistryMock {
  private state: ContractState = {
    nodes: new Map(),
    admins: new Map([["deployer", { active: true }]]),
    minStake: 1000000, // 1 STX in microSTX
    contractPaused: false,
    nodeCount: 0,
    contractOwner: "deployer",
  };

  private ERR_UNAUTHORIZED = 100;
  private ERR_ALREADY_REGISTERED = 101;
  private ERR_INVALID_STAKE = 102;
  private ERR_INVALID_RESOURCES = 103;
  private ERR_NODE_NOT_FOUND = 104;
  private ERR_CONTRACT_PAUSED = 105;
  private ERR_INVALID_ADMIN = 106;
  private ERR_INVALID_STATUS = 107;
  private MIN_COMPUTE = 100;
  private MIN_STORAGE = 1000000;
  private MAX_NODES = 1000;
  private SLASH_PERCENTAGE = 10;

  private blockHeight = 1000;

  // Mock STX transfer
  private stxTransfer = vi.fn().mockReturnValue({ ok: true, value: true });

  getNodeDetails(nodeId: string): ClarityResponse<NodeRecord | null> {
    return { ok: true, value: this.state.nodes.get(nodeId) ?? null };
  }

  isNodeRegistered(nodeId: string): ClarityResponse<boolean> {
    return { ok: true, value: this.state.nodes.has(nodeId) };
  }

  getMinStake(): ClarityResponse<number> {
    return { ok: true, value: this.state.minStake };
  }

  isContractPaused(): ClarityResponse<boolean> {
    return { ok: true, value: this.state.contractPaused };
  }

  getNodeCount(): ClarityResponse<number> {
    return { ok: true, value: this.state.nodeCount };
  }

  registerNode(caller: string, stake: number, compute: number, storage: number): ClarityResponse<boolean> {
    if (this.state.contractPaused) {
      return { ok: false, value: this.ERR_CONTRACT_PAUSED };
    }
    if (this.state.nodes.has(caller)) {
      return { ok: false, value: this.ERR_ALREADY_REGISTERED };
    }
    if (stake < this.state.minStake) {
      return { ok: false, value: this.ERR_INVALID_STAKE };
    }
    if (compute < this.MIN_COMPUTE || storage < this.MIN_STORAGE) {
      return { ok: false, value: this.ERR_INVALID_RESOURCES };
    }
    if (this.state.nodeCount >= this.MAX_NODES) {
      return { ok: false, value: this.ERR_INVALID_RESOURCES };
    }
    this.stxTransfer(stake, caller, this.state.contractOwner);
    this.state.nodes.set(caller, {
      stake,
      compute,
      storage,
      reputation: 0,
      status: "active",
      lastUpdated: this.blockHeight,
    });
    this.state.nodeCount += 1;
    return { ok: true, value: true };
  }

  updateNodeResources(caller: string, compute: number, storage: number): ClarityResponse<boolean> {
    if (this.state.contractPaused) {
      return { ok: false, value: this.ERR_CONTRACT_PAUSED };
    }
    if (!this.state.nodes.has(caller)) {
      return { ok: false, value: this.ERR_NODE_NOT_FOUND };
    }
    if (compute < this.MIN_COMPUTE || storage < this.MIN_STORAGE) {
      return { ok: false, value: this.ERR_INVALID_RESOURCES };
    }
    const node = this.state.nodes.get(caller)!;
    this.state.nodes.set(caller, {
      ...node,
      compute,
      storage,
      lastUpdated: this.blockHeight,
    });
    return { ok: true, value: true };
  }

  slashNode(caller: string, nodeId: string): ClarityResponse<boolean> {
    if (!this.state.admins.get(caller)?.active) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    if (!this.state.nodes.has(nodeId)) {
      return { ok: false, value: this.ERR_NODE_NOT_FOUND };
    }
    const node = this.state.nodes.get(nodeId)!;
    const slashAmount = Math.floor((node.stake * this.SLASH_PERCENTAGE) / 100);
    const newStake = node.stake - slashAmount;
    const newStatus = newStake >= this.state.minStake ? "active" : "suspended";
    this.state.nodes.set(nodeId, {
      ...node,
      stake: newStake >= this.state.minStake ? newStake : 0,
      status: newStatus,
      lastUpdated: this.blockHeight,
    });
    if (slashAmount > 0) {
      this.stxTransfer(slashAmount, this.state.contractOwner, this.state.contractOwner);
    }
    return { ok: true, value: true };
  }

  addAdmin(caller: string, newAdmin: string): ClarityResponse<boolean> {
    if (!this.state.admins.get(caller)?.active) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    if (this.state.admins.has(newAdmin)) {
      return { ok: false, value: this.ERR_ALREADY_REGISTERED };
    }
    this.state.admins.set(newAdmin, { active: true });
    return { ok: true, value: true };
  }

  removeAdmin(caller: string, admin: string): ClarityResponse<boolean> {
    if (!this.state.admins.get(caller)?.active) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    if (!this.state.admins.has(admin)) {
      return { ok: false, value: this.ERR_NODE_NOT_FOUND };
    }
    this.state.admins.set(admin, { active: false });
    return { ok: true, value: true };
  }

  pauseContract(caller: string): ClarityResponse<boolean> {
    if (!this.state.admins.get(caller)?.active) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    this.state.contractPaused = true;
    return { ok: true, value: true };
  }

  unpauseContract(caller: string): ClarityResponse<boolean> {
    if (!this.state.admins.get(caller)?.active) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    this.state.contractPaused = false;
    return { ok: true, value: true };
  }

  updateNodeStatus(caller: string, nodeId: string, status: string): ClarityResponse<boolean> {
    if (!this.state.admins.get(caller)?.active) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    if (!this.state.nodes.has(nodeId)) {
      return { ok: false, value: this.ERR_NODE_NOT_FOUND };
    }
    if (!["active", "suspended", "inactive"].includes(status)) {
      return { ok: false, value: this.ERR_INVALID_STATUS };
    }
    const node = this.state.nodes.get(nodeId)!;
    this.state.nodes.set(nodeId, {
      ...node,
      status,
      lastUpdated: this.blockHeight,
    });
    return { ok: true, value: true };
  }

  withdrawStake(caller: string): ClarityResponse<boolean> {
    if (this.state.contractPaused) {
      return { ok: false, value: this.ERR_CONTRACT_PAUSED };
    }
    if (!this.state.nodes.has(caller)) {
      return { ok: false, value: this.ERR_NODE_NOT_FOUND };
    }
    const node = this.state.nodes.get(caller)!;
    if (node.status !== "inactive") {
      return { ok: false, value: this.ERR_INVALID_STATUS };
    }
    this.stxTransfer(node.stake, this.state.contractOwner, caller);
    this.state.nodes.delete(caller);
    this.state.nodeCount -= 1;
    return { ok: true, value: true };
  }

  // Helper to simulate block height increase
  incrementBlockHeight() {
    this.blockHeight += 1;
  }
}

// Test setup
const accounts = {
  deployer: "deployer",
  node1: "node_1",
  node2: "node_2",
  nonAdmin: "wallet_1",
};

describe("NodeRegistry Contract", () => {
  let contract: NodeRegistryMock;

  beforeEach(() => {
    contract = new NodeRegistryMock();
    vi.resetAllMocks();
  });

  it("should initialize with correct state", () => {
    expect(contract.getMinStake()).toEqual({ ok: true, value: 1000000 });
    expect(contract.isContractPaused()).toEqual({ ok: true, value: false });
    expect(contract.getNodeCount()).toEqual({ ok: true, value: 0 });
  });

  it("should allow node registration with valid parameters", () => {
    const result = contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    expect(result).toEqual({ ok: true, value: true });
    expect(contract.isNodeRegistered(accounts.node1)).toEqual({ ok: true, value: true });
    expect(contract.getNodeDetails(accounts.node1)).toEqual({
      ok: true,
      value: expect.objectContaining({
        stake: 2000000,
        compute: 200,
        storage: 2000000,
        reputation: 0,
        status: "active",
      }),
    });
    expect(contract.getNodeCount()).toEqual({ ok: true, value: 1 });
    expect(contract.stxTransfer).toHaveBeenCalledWith(2000000, accounts.node1, accounts.deployer);
  });

  it("should prevent registration with insufficient stake", () => {
    const result = contract.registerNode(accounts.node1, 500000, 200, 2000000);
    expect(result).toEqual({ ok: false, value: 102 });
    expect(contract.isNodeRegistered(accounts.node1)).toEqual({ ok: true, value: false });
  });

  it("should prevent registration with invalid resources", () => {
    const result = contract.registerNode(accounts.node1, 2000000, 50, 2000000);
    expect(result).toEqual({ ok: false, value: 103 });
    expect(contract.isNodeRegistered(accounts.node1)).toEqual({ ok: true, value: false });
  });

  it("should prevent duplicate node registration", () => {
    contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    const result = contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    expect(result).toEqual({ ok: false, value: 101 });
  });

  it("should allow node resource updates", () => {
    contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    const result = contract.updateNodeResources(accounts.node1, 300, 3000000);
    expect(result).toEqual({ ok: true, value: true });
    expect(contract.getNodeDetails(accounts.node1)).toEqual({
      ok: true,
      value: expect.objectContaining({
        compute: 300,
        storage: 3000000,
        lastUpdated: 1000,
      }),
    });
  });

  it("should prevent resource updates for unregistered nodes", () => {
    const result = contract.updateNodeResources(accounts.node1, 300, 3000000);
    expect(result).toEqual({ ok: false, value: 104 });
  });

  it("should allow admin to slash node stake", () => {
    contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    const result = contract.slashNode(accounts.deployer, accounts.node1);
    expect(result).toEqual({ ok: true, value: true });
    expect(contract.getNodeDetails(accounts.node1)).toEqual({
      ok: true,
      value: expect.objectContaining({
        stake: 1800000, // 2000000 - 10%
        status: "active",
      }),
    });
    expect(contract.stxTransfer).toHaveBeenCalledWith(200000, accounts.deployer, accounts.deployer);
  });

  it("should suspend node if stake falls below minimum after slashing", () => {
    contract.registerNode(accounts.node1, 1100000, 200, 2000000);
    const result = contract.slashNode(accounts.deployer, accounts.node1);
    expect(result).toEqual({ ok: true, value: true });
    expect(contract.getNodeDetails(accounts.node1)).toEqual({
      ok: true,
      value: expect.objectContaining({
        stake: 0,
        status: "suspended",
      }),
    });
  });

  it("should prevent non-admin from slashing", () => {
    contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    const result = contract.slashNode(accounts.nonAdmin, accounts.node1);
    expect(result).toEqual({ ok: false, value: 100 });
  });

  it("should allow admin to add new admin", () => {
    const result = contract.addAdmin(accounts.deployer, accounts.node1);
    expect(result).toEqual({ ok: true, value: true });
    const slashResult = contract.slashNode(accounts.node1, accounts.node2);
    expect(slashResult).toEqual({ ok: false, value: 104 }); // Node2 not registered, but node1 is admin
  });

  it("should allow admin to remove admin", () => {
    contract.addAdmin(accounts.deployer, accounts.node1);
    const result = contract.removeAdmin(accounts.deployer, accounts.node1);
    expect(result).toEqual({ ok: true, value: true });
    const slashResult = contract.slashNode(accounts.node1, accounts.node2);
    expect(slashResult).toEqual({ ok: false, value: 100 }); // node1 no longer admin
  });

  it("should allow admin to pause and unpause contract", () => {
    const pauseResult = contract.pauseContract(accounts.deployer);
    expect(pauseResult).toEqual({ ok: true, value: true });
    expect(contract.isContractPaused()).toEqual({ ok: true, value: true });

    const registerDuringPause = contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    expect(registerDuringPause).toEqual({ ok: false, value: 105 });

    const unpauseResult = contract.unpauseContract(accounts.deployer);
    expect(unpauseResult).toEqual({ ok: true, value: true });
    expect(contract.isContractPaused()).toEqual({ ok: true, value: false });
  });

  it("should allow admin to update node status", () => {
    contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    const result = contract.updateNodeStatus(accounts.deployer, accounts.node1, "inactive");
    expect(result).toEqual({ ok: true, value: true });
    expect(contract.getNodeDetails(accounts.node1)).toEqual({
      ok: true,
      value: expect.objectContaining({
        status: "inactive",
      }),
    });
  });

  it("should prevent invalid status updates", () => {
    contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    const result = contract.updateNodeStatus(accounts.deployer, accounts.node1, "invalid");
    expect(result).toEqual({ ok: false, value: 107 });
  });

  it("should allow node to withdraw stake when inactive", () => {
    contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    contract.updateNodeStatus(accounts.deployer, accounts.node1, "inactive");
    const result = contract.withdrawStake(accounts.node1);
    expect(result).toEqual({ ok: true, value: true });
    expect(contract.isNodeRegistered(accounts.node1)).toEqual({ ok: true, value: false });
    expect(contract.getNodeCount()).toEqual({ ok: true, value: 0 });
    expect(contract.stxTransfer).toHaveBeenCalledWith(2000000, accounts.deployer, accounts.node1);
  });

  it("should prevent stake withdrawal when not inactive", () => {
    contract.registerNode(accounts.node1, 2000000, 200, 2000000);
    const result = contract.withdrawStake(accounts.node1);
    expect(result).toEqual({ ok: false, value: 107 });
  });
});