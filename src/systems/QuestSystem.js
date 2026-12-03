import { QUESTS } from '../data/quests.js';

export class QuestSystem {
  constructor(state, inventorySystem, onEvent) {
    this.state = state;
    this.inventory = inventorySystem;
    this.onEvent = onEvent || (() => {});
    if (!Array.isArray(this.state.quests.ready)) {
      this.state.quests.ready = [];
    }
  }

  setState(state) {
    this.state = state;
    if (!Array.isArray(this.state.quests.ready)) {
      this.state.quests.ready = [];
    }
  }

  startQuest(questId) {
    const q = QUESTS[questId];
    if (!q) return false;
    if (
      this.state.quests.active.includes(questId) ||
      this.state.quests.ready.includes(questId) ||
      this.state.quests.completed.includes(questId)
    ) {
      return false;
    }
    this.state.quests.active.push(questId);
    if (!this.state.quests.progress[questId]) {
      this.state.quests.progress[questId] = {};
    }
    this.onEvent('quest_started', q);
    this.syncDynamicObjectives();
    return true;
  }

  getObjectiveProgress(questId, obj) {
    if (obj.type === 'collect') {
      return Math.min(obj.required, this.inventory.getItemCount(obj.target));
    }
    if (obj.type === 'flag') {
      return this.state.flags[obj.target] ? 1 : 0;
    }
    const qProg = this.state.quests.progress[questId] || {};
    return Math.min(obj.required, qProg[obj.id] || 0);
  }

  isQuestReadyToComplete(questId) {
    const q = QUESTS[questId];
    if (!q) return false;
    return q.objectives.every((obj) => this.getObjectiveProgress(questId, obj) >= obj.required);
  }

  recordAction(type, target, amount = 1) {
    let changed = false;
    for (const questId of [...this.state.quests.active]) {
      const q = QUESTS[questId];
      if (!q) continue;
      if (!this.state.quests.progress[questId]) {
        this.state.quests.progress[questId] = {};
      }
      const qProg = this.state.quests.progress[questId];

      for (const obj of q.objectives) {
        if (obj.type === type && (obj.target === target || obj.target === 'any')) {
          const prev = qProg[obj.id] || 0;
          const next = Math.min(obj.required, prev + amount);
          if (next !== prev) {
            qProg[obj.id] = next;
            changed = true;
          }
        }
      }

      if (this.isQuestReadyToComplete(questId)) {
        this.handleReadyQuest(questId);
        changed = true;
      }
    }

    if (!changed) {
      this.syncDynamicObjectives();
    } else {
      this.onEvent('quest_updated');
    }
  }

  syncDynamicObjectives() {
    for (const questId of [...this.state.quests.active]) {
      if (this.isQuestReadyToComplete(questId)) {
        this.handleReadyQuest(questId);
      }
    }
    this.onEvent('quest_updated');
  }

  handleReadyQuest(questId) {
    const q = QUESTS[questId];
    if (!q) return;
    if (q.turnInNpc) {
      this.state.quests.active = this.state.quests.active.filter((id) => id !== questId);
      if (!this.state.quests.ready.includes(questId)) {
        this.state.quests.ready.push(questId);
        this.onEvent('quest_ready', q);
      }
    } else {
      this.completeQuest(questId);
    }
  }

  turnInQuestsForNpc(npcId) {
    const turnedIn = [];
    for (const questId of [...this.state.quests.ready]) {
      const q = QUESTS[questId];
      if (q && q.turnInNpc === npcId) {
        this.completeQuest(questId);
        turnedIn.push(q);
      }
    }
    return turnedIn;
  }

  completeQuest(questId) {
    const q = QUESTS[questId];
    if (!q) return;
    this.state.quests.active = this.state.quests.active.filter((id) => id !== questId);
    this.state.quests.ready = this.state.quests.ready.filter((id) => id !== questId);
    if (!this.state.quests.completed.includes(questId)) {
      this.state.quests.completed.push(questId);
    }

    // Grant rewards safely; track any overflow items when bag is full
    const rew = q.reward || {};
    if (rew.gold) this.state.player.gold += rew.gold;
    const overflowItems = [];
    if (rew.items) {
      rew.items.forEach((itemId) => {
        if (!this.inventory.addItem(itemId, 1)) {
          overflowItems.push(itemId);
        }
      });
    }
    this.onEvent('quest_completed', { ...q, overflowItems });

    if (q.nextQuest) {
      this.startQuest(q.nextQuest);
    }
  }

  getActiveQuests() {
    const readyList = this.state.quests.ready
      .map((id) => {
        const def = QUESTS[id];
        if (!def) return null;
        return {
          ...def,
          isReadyToTurnIn: true,
          objectives: [
            {
              id: `turnin_${id}`,
              text: `Return to ${def.turnInName || def.turnInNpc}`,
              current: 0,
              required: 1
            }
          ]
        };
      })
      .filter(Boolean);

    const activeList = this.state.quests.active
      .map((id) => {
        const def = QUESTS[id];
        if (!def) return null;
        return {
          ...def,
          isReadyToTurnIn: false,
          objectives: def.objectives.map((obj) => ({
            ...obj,
            current: this.getObjectiveProgress(id, obj)
          }))
        };
      })
      .filter(Boolean);

    return [...readyList, ...activeList];
  }

  getCompletedQuests() {
    return this.state.quests.completed.map((id) => QUESTS[id]).filter(Boolean);
  }
}
