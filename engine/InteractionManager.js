export class InteractionManager {
  actions = new Set();
  focused = null;

  register(actions) {
    for (const action of actions) this.actions.add(action);
    return () => {
      for (const action of actions) this.actions.delete(action);
      if (actions.includes(this.focused)) this.focused = null;
    };
  }

  nearest(position) {
    let best = Infinity, result = null;
    for (const action of this.actions) {
      if (action.available && !action.available(position)) continue;
      const distance = position.distanceTo(action.position);
      if (distance <= action.radius && distance < best) {
        result = action;
        best = distance;
      }
    }
    return result;
  }

  activate(position) {
    if (this.focused) {
      this.focused = null;
      return;
    }
    const action = this.nearest(position);
    if (action?.trigger) action.trigger(position);
    else this.focused = action;
  }
}
