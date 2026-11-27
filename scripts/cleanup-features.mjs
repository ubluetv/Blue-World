import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync('data/world.db');
db.exec("UPDATE plots SET owner_id = NULL, owner_kind = 'none', building_json = NULL WHERE owner_id IS NOT NULL AND owner_kind = 'player' AND building_json IS NULL");
db.exec("DELETE FROM land_transactions WHERE kind IN ('m3-terreno','m6-presidencia')");
db.exec("DELETE FROM world_events WHERE kind IN ('mission_land_reward','race_reward','citizen_joined')");
console.log('cleaned');
db.close();
