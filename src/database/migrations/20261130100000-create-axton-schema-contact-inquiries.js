'use strict';

/**
 * Axton (the Axton marketing site, axton-core-logic) keeps its data in its own `axton` schema, apart
 * from the Rocket Listing tables in `public` and `config`. This only ADDS: the schema (if missing) and
 * one table. It never alters or removes anything that already exists.
 */
const SCHEMA = 'axton';
const TABLE = { tableName: 'contact_inquiries', schema: SCHEMA };

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `CREATE SCHEMA IF NOT EXISTS "${SCHEMA}";`,
        { transaction },
      );

      await queryInterface.createTable(
        TABLE,
        {
          inquiryId: {
            type: Sequelize.UUID,
            defaultValue: Sequelize.UUIDV4,
            primaryKey: true,
          },
          name: { type: Sequelize.STRING(120), allowNull: false },
          email: { type: Sequelize.STRING(254), allowNull: false },
          company: { type: Sequelize.STRING(160), allowNull: false },
          website: { type: Sequelize.STRING(255), allowNull: true },
          message: { type: Sequelize.TEXT, allowNull: false },
          budgetRange: { type: Sequelize.STRING(32), allowNull: false },
          customBudget: { type: Sequelize.DECIMAL(14, 2), allowNull: true },
          timeline: { type: Sequelize.STRING(32), allowNull: false },
          status: {
            type: Sequelize.STRING(16),
            allowNull: false,
            defaultValue: 'new',
          },
          ipAddress: { type: Sequelize.STRING(64), allowNull: true },
          userAgent: { type: Sequelize.STRING(512), allowNull: true },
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

      await queryInterface.addIndex(TABLE, ['createdAt'], {
        name: 'axton_contact_inquiries_created_at',
        transaction,
      });
      await queryInterface.addIndex(TABLE, ['email'], {
        name: 'axton_contact_inquiries_email',
        transaction,
      });
    });
  },

  /**
   * Deliberately refuses: this database is production, and undoing would drop the table with the
   * inquiries in it. Remove anything here by hand, after a backup, if it is ever really needed.
   */
  async down() {
    throw new Error(
      'Refusing to undo create-axton-schema-contact-inquiries: it would drop axton.contact_inquiries and its data.',
    );
  },
};
