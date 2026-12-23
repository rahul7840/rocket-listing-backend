'use strict';

/**
 * Ultra teams: an Ultra seller creates one team and adds people by email; each person who accepts gets Max.
 * Adds TWO new tables and their indexes. Nothing existing is altered or deleted.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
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
    };

    await queryInterface.createTable('teams', {
      teamId: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      // One team per owner.
      ownerUserId: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: { model: 'users', key: 'userId' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(60), allowNull: false },
      ...timestamps,
    });

    await queryInterface.createTable('team_members', {
      teamMemberId: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      teamId: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'teams', key: 'teamId' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      // Lower case. The person joins by signing in with this Google account.
      email: { type: Sequelize.STRING(254), allowNull: false },
      name: { type: Sequelize.STRING(60), allowNull: false },
      // A built-in picture of the website (p1 - p4), or 'initials'.
      avatar: { type: Sequelize.STRING(8), allowNull: false },
      // invited | active | declined
      status: {
        type: Sequelize.STRING(16),
        allowNull: false,
        defaultValue: 'invited',
      },
      // Set when the person accepts.
      userId: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'users', key: 'userId' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      joinedAt: { type: Sequelize.DATE, allowNull: true },
      ...timestamps,
    });

    await queryInterface.addIndex('team_members', ['teamId', 'email'], {
      unique: true,
      name: 'team_members_team_id_email_unique',
    });
    await queryInterface.addIndex('team_members', ['email'], {
      name: 'team_members_email',
    });
    // A person works in one team at a time.
    await queryInterface.addIndex('team_members', ['userId'], {
      unique: true,
      name: 'team_members_user_id_active_unique',
      where: { status: 'active' },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('team_members');
    await queryInterface.dropTable('teams');
  },
};
