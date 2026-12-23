'use strict';

const { randomUUID } = require('crypto');

/**
 * Ultra teams (plan feature `team.members`): how many people an owner can add. Ultra (code ROCKET): 10. Plans without
 * a row cannot create a team. To open teams to another plan, or change the 10, edit the feature in the admin panel.
 *
 * Also names the ROCKET plan "Ultra", as it is called on the website. The code stays ROCKET.
 *
 * Idempotent: an existing feature row or a name edited in the admin panel is never overwritten.
 */
const FEATURE_KEY = 'team.members';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const [plan] = await queryInterface.sequelize.query(
      `SELECT "planId" FROM plans WHERE code = 'ROCKET';`,
      { type: Sequelize.QueryTypes.SELECT },
    );
    if (!plan) return;

    const now = new Date();
    await queryInterface.bulkInsert(
      'plan_features',
      [
        {
          planFeatureId: randomUUID(),
          planId: plan.planId,
          featureKey: FEATURE_KEY,
          valueType: 'limit',
          boolValue: null,
          limitValue: 10,
          isUnlimited: false,
          period: null,
          metadata: JSON.stringify({}),
          createdAt: now,
          updatedAt: now,
        },
      ],
      { ignoreDuplicates: true },
    );
    await queryInterface.sequelize.query(
      `UPDATE plans SET name = 'Ultra', "updatedAt" = now() WHERE code = 'ROCKET' AND name = 'Rocket';`,
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('plan_features', {
      featureKey: FEATURE_KEY,
    });
    await queryInterface.sequelize.query(
      `UPDATE plans SET name = 'Rocket' WHERE code = 'ROCKET' AND name = 'Ultra';`,
    );
  },
};
