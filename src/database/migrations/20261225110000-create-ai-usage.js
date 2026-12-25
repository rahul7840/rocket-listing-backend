'use strict';

/**
 * AI usage. `ai_usage_daily` holds one row per (day, user, feature, model) that every AI call adds to, so it stays small
 * however many calls there are; `users` gets each person's running totals. Days are Indian days (Asia/Kolkata).
 * Costs are millionths of a US dollar. No foreign key on purpose: what was spent stays after a user is deleted.
 * Adds ONE new table and TWO columns with a constant default (no table rewrite). Nothing existing is changed or deleted.
 *
 * @type {import('sequelize-cli').Migration}
 */
const count = (Sequelize, type) => ({
  type: Sequelize[type],
  allowNull: false,
  defaultValue: 0,
});

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Adding a column needs a moment alone with `users`: give up instead of making sign-ins wait behind it.
      await queryInterface.sequelize.query("SET LOCAL lock_timeout = '5s'", {
        transaction,
      });
      await queryInterface.createTable(
        'ai_usage_daily',
        {
          day: { type: Sequelize.DATEONLY, primaryKey: true },
          userId: { type: Sequelize.UUID, primaryKey: true },
          // listing_fill | keyword_research | product_report
          feature: { type: Sequelize.STRING(32), primaryKey: true },
          model: { type: Sequelize.STRING(64), primaryKey: true },
          calls: count(Sequelize, 'INTEGER'),
          failedCalls: count(Sequelize, 'INTEGER'),
          inputTokens: count(Sequelize, 'BIGINT'),
          // The part of inputTokens that was billed at the lower cached price.
          cachedTokens: count(Sequelize, 'BIGINT'),
          // Includes the model's thinking tokens, which are billed as output.
          outputTokens: count(Sequelize, 'BIGINT'),
          costMicros: count(Sequelize, 'BIGINT'),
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
      await queryInterface.addIndex('ai_usage_daily', ['userId', 'day'], {
        name: 'ai_usage_daily_user_day',
        transaction,
      });
      await queryInterface.addColumn(
        'users',
        'aiTokensUsed',
        count(Sequelize, 'BIGINT'),
        { transaction },
      );
      await queryInterface.addColumn(
        'users',
        'aiCostMicros',
        count(Sequelize, 'BIGINT'),
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'aiCostMicros');
    await queryInterface.removeColumn('users', 'aiTokensUsed');
    await queryInterface.dropTable('ai_usage_daily');
  },
};
