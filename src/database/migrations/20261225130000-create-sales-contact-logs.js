'use strict';

/**
 * Sales: what a sales person wrote down each time they contacted (or tried to contact) a user. Rows are only ever
 * added; a user's newest row is where things stand, the older ones are the history.
 * Adds ONE new table and its indexes. Nothing existing is altered or deleted.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sales_contact_logs', {
      salesContactLogId: {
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
      // false: they tried and did not get through.
      contacted: { type: Sequelize.BOOLEAN, allowNull: false },
      // interested | thinking | needs_help | not_interested | do_not_contact, or no_answer | wrong_number
      response: { type: Sequelize.STRING(24), allowNull: false },
      // whatsapp | call | other
      channel: { type: Sequelize.STRING(16), allowNull: false },
      // rocket_plan | website | pos | app | automation | design | marketing | other
      interests: {
        type: Sequelize.ARRAY(Sequelize.STRING(32)),
        allowNull: false,
        defaultValue: [],
      },
      // What the user said or asked for.
      notes: { type: Sequelize.TEXT, allowNull: true },
      followUpOn: { type: Sequelize.DATEONLY, allowNull: true },
      followUpNote: { type: Sequelize.STRING(300), allowNull: true },
      // Who spoke to the user, as text: sales people may share one admin login.
      salesPerson: { type: Sequelize.STRING(120), allowNull: false },
      // The admin account that saved it.
      adminUserId: { type: Sequelize.UUID, allowNull: true },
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
      'sales_contact_logs',
      ['userId', { name: 'createdAt', order: 'DESC' }],
      { name: 'sales_contact_logs_user_newest' },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('sales_contact_logs');
  },
};
