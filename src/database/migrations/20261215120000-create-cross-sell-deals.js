'use strict';

/**
 * Cross-selling: side projects the team builds and bills for outside the Rocket Listing plans (a client's website,
 * a POS, an app). One row per deal, entered by hand in the admin panel; the dashboard sums what was received.
 * Adds ONE new table and its indexes. Nothing existing is altered or deleted.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('cross_sell_deals', {
      crossSellDealId: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      clientName: { type: Sequelize.STRING(120), allowNull: false },
      // The client's site, e.g. "dotgol.in".
      website: { type: Sequelize.STRING(255), allowNull: true },
      // What was built, e.g. "Website + POS system".
      project: { type: Sequelize.STRING(160), allowNull: false },
      // website | pos | app | automation | design | marketing | other
      services: {
        type: Sequelize.ARRAY(Sequelize.STRING(32)),
        allowNull: false,
        defaultValue: [],
      },
      // Paise: the agreed price and what has come in so far.
      amount: { type: Sequelize.INTEGER, allowNull: false },
      received: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      // proposal | in_progress | delivered | cancelled
      status: {
        type: Sequelize.STRING(16),
        allowNull: false,
        defaultValue: 'in_progress',
      },
      // The day the deal was agreed, and the day money last came in.
      wonAt: { type: Sequelize.DATEONLY, allowNull: false },
      paidAt: { type: Sequelize.DATEONLY, allowNull: true },
      contactName: { type: Sequelize.STRING(120), allowNull: true },
      contactPhone: { type: Sequelize.STRING(20), allowNull: true },
      contactEmail: { type: Sequelize.STRING(254), allowNull: true },
      // A screenshot or logo of the delivered work.
      imageUrl: { type: Sequelize.STRING(500), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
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

    await queryInterface.addIndex('cross_sell_deals', ['wonAt'], {
      name: 'cross_sell_deals_won_at',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('cross_sell_deals');
  },
};
