import { DIALOGUES } from '../data/dialogue.js';

export class DialogueSystem {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.current = null;
    this.lineIndex = 0;
  }

  start(dialogueId, onComplete = null) {
    const def = DIALOGUES[dialogueId];
    if (!def) return;
    const state = this.scene.gameState;

    // Turn in any ready quests owned by this NPC
    const turnedIn = this.scene.questSystem.turnInQuestsForNpc(dialogueId);
    const turnInLines = turnedIn.map(
      (q) => `Well done, Kael! You completed "${q.title}". Take your reward (+${q.reward?.gold || 0}G, +${q.reward?.xp || 0} XP).`
    );

    let lines = [...def.lines];
    if (dialogueId === 'elder_rowan' && state.quests.completed.includes('q_awakening') && def.afterQuestLines) {
      lines = [...def.afterQuestLines];
    }
    if (turnInLines.length > 0) {
      lines = [...turnInLines, ...lines];
    }

    this.isOpen = true;
    this.current = {
      id: dialogueId,
      name: def.name,
      portrait: def.portrait ?? 0,
      lines,
      action: def.action || null,
      shopKey: def.shopKey || null,
      givesQuests: def.givesQuests || [],
      choices: this.filterChoices(def.choices || [], state),
      onComplete
    };
    this.lineIndex = 0;
    this.emitCurrent();
  }

  filterChoices(choices, state) {
    return choices.filter((c) => {
      if (c.requiresUnacceptedQuest) {
        const qid = c.requiresUnacceptedQuest;
        if (
          state.quests.active.includes(qid) ||
          (state.quests.ready || []).includes(qid) ||
          state.quests.completed.includes(qid)
        ) {
          return false;
        }
      }
      return true;
    });
  }

  advance() {
    if (!this.isOpen || !this.current) return;
    if (this.lineIndex === this.current.lines.length - 1 && this.current.choices.length > 0) {
      this.choose(0);
      return;
    }
    this.lineIndex++;
    if (this.lineIndex >= this.current.lines.length) {
      this.close(true);
    } else {
      this.emitCurrent();
    }
  }

  choose(index) {
    if (!this.isOpen || !this.current) return;
    const choice = this.current.choices[index];
    if (!choice) return;

    if (choice.givesQuests && choice.givesQuests.length) {
      choice.givesQuests.forEach((qid) => this.scene.questSystem.startQuest(qid));
    }

    if (choice.shopKey) {
      const name = this.current.name;
      this.close(false);
      this.scene.events.emit('ui:open_shop', { title: name, shopKey: choice.shopKey });
      return;
    }

    if (choice.reply) {
      this.current.lines = [choice.reply];
      this.current.choices = [];
      this.lineIndex = 0;
      this.emitCurrent();
      return;
    }

    this.close(true);
  }

  close(completed = false) {
    const finished = this.current;
    this.isOpen = false;
    this.current = null;
    this.lineIndex = 0;
    this.scene.events.emit('dialogue:close');

    if (completed && finished) {
      if (finished.givesQuests && finished.givesQuests.length) {
        finished.givesQuests.forEach((qid) => this.scene.questSystem.startQuest(qid));
      }
      if (finished.action === 'shop') {
        this.scene.events.emit('ui:open_shop', { title: finished.name, shopKey: finished.shopKey || 'all' });
      }
      if (finished.onComplete) {
        finished.onComplete();
      }
    }
  }

  emitCurrent() {
    const isLast = this.lineIndex >= this.current.lines.length - 1;
    this.scene.events.emit('dialogue:show', {
      name: this.current.name,
      portrait: this.current.portrait,
      text: this.current.lines[this.lineIndex],
      hasMore: !isLast,
      choices: isLast ? this.current.choices : [],
      action: this.current.action
    });
  }
}
