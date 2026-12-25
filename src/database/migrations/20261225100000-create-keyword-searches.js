'use strict';

/**
 * Keyword research: one row per search a seller ran. It lets the same search be opened again without using the plan's
 * `keyword.research` allowance, keeps failed searches from being retried without end, and is what the admin panel lists.
 * Adds ONE new table and its indexes. Nothing existing is altered or deleted.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('keyword_searches', {
      keywordSearchId: {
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
      // ideas (one typed word) | product (from product details)
      kind: { type: Sequelize.STRING(16), allowNull: false },
      platform: { type: Sequelize.STRING(16), allowNull: false },
      // The typed keyword, or the product name.
      query: { type: Sequelize.STRING(200), allowNull: false },
      // sha256 of everything that was sent, to recognise the same search.
      inputHash: { type: Sequelize.STRING(64), allowNull: false },
      // done | failed
      status: { type: Sequelize.STRING(16), allowNull: false },
      keywordsCount: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      result: { type: Sequelize.JSONB, allowNull: true },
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
    await queryInterface.addIndex('keyword_searches', ['userId', 'createdAt'], {
      name: 'keyword_searches_user_created_at',
    });
    await queryInterface.addIndex('keyword_searches', ['createdAt'], {
      name: 'keyword_searches_created_at',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('keyword_searches');
  },
};
