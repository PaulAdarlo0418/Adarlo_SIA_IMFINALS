const { migrateLegacyMovies, removeDuplicates } = require('../services/maintenanceService');

// POST /api/admin/migrate-legacy  converts old-format movies to the current structure
const migrate = async (req, res) => {
  const migrated = await migrateLegacyMovies();
  res.json({ message: `Migrated ${migrated} movie(s).`, migrated });
};

// POST /api/admin/remove-duplicates  keeps the oldest copy of repeated records
const dedupe = async (req, res) => {
  const removed = await removeDuplicates(req.user);
  res.json({ message: 'Duplicates removed.', removed });
};

module.exports = { migrate, dedupe };
