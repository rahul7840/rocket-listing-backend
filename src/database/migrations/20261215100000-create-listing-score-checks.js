'use strict';

/**
 * Listing Score: one row per (user, listing, month) a seller checked with the extension's score card. It is both the
 * usage record (the first check of a listing in a month uses one of the plan's `listing.score` allowance; checking the
 * same listing again does not) and the analytics trail (who uses it, how often, the scores they get).
 * Adds ONE new table and its indexes. Nothing existing is altered or deleted.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('listing_score_checks', {
      listingScoreCheckId: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      userId: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'userId' },
        onDelete: 'CASCADE',
      },
      // What identifies the listing: Meesho's product id on an edit page, else the form's own page path.
      listingKey: { type: Sequelize.STRING(200), allowNull: false },
      // "2026-12": the month the check counts in.
      periodKey: { type: Sequelize.STRING(7), allowNull: false },
      productId: { type: Sequelize.STRING(64), allowNull: true },
      category: { type: Sequelize.STRING(200), allowNull: true },
      // edit | add
      pageKind: { type: Sequelize.STRING(16), allowNull: true },
      // Latest, first and best score seen (10 to 100).
      score: { type: Sequelize.INTEGER, allowNull: false },
      firstScore: { type: Sequelize.INTEGER, allowNull: false },
      bestScore: { type: Sequelize.INTEGER, allowNull: false },
      checksCount: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
    });

    await queryInterface.addIndex(
      'listing_score_checks',
      ['userId', 'listingKey', 'periodKey'],
      { name: 'listing_score_checks_user_listing_period', unique: true },
    );
    await queryInterface.addIndex('listing_score_checks', ['createdAt'], {
      name: 'listing_score_checks_created_at',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('listing_score_checks');
  },
};
