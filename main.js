// starts the game once every feature file has plugged itself in
const hot = self.claude?.hot; hot?.snapshot?.(pack);
hot?.ready ? hot.ready(boot) : boot(hot?.data);
