'use strict';

/**
 * Call-back requests from the "Get your own website" ad on the Rocket Listing blog.
 * Adds ONE new table and its index. Nothing existing is altered or deleted.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'website_leads',
        {
          websiteLeadId: {
            type: Sequelize.UUID,
            defaultValue: Sequelize.UUIDV4,
            primaryKey: true,
          },
          name: { type: Sequelize.STRING(120), allowNull: false },
          // "+91" and 10 digits.
          mobileNumber: { type: Sequelize.STRING(20), allowNull: false },
          message: { type: Sequelize.TEXT, allowNull: true },
          // The page the form was sent from, e.g. "/blog/meesho-gst".
          sourcePath: { type: Sequelize.STRING(255), allowNull: true },
          // new | contacted | closed
          status: {
            type: Sequelize.STRING(16),
            allowNull: false,
            defaultValue: 'new',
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
        },
        { transaction },
      );
      await queryInterface.addIndex('website_leads', ['createdAt'], {
        name: 'website_leads_created_at',
        transaction,
      });
    });
  },

  /** Refuses on purpose: undoing would drop the table with real people's requests in it. */
  async down() {
    throw new Error(
      'Refusing to undo create-website-leads: it would drop website_leads and its data.',
    );
  },
};
