'use strict';

const { randomUUID } = require('crypto');

/**
 * Keyword research in the extension (plan feature `keyword.research`), a monthly limit counted per search:
 *
 *  - Max, Ultra (code ROCKET): 100 a month.
 *  - Free, Pro:                no row, which the backend denies by default.
 *
 * Idempotent on the (planId, featureKey) unique index: a row that already exists (e.g. a limit edited in the admin
 * panel) is never overwritten. Needs the plans seeder first (file order handles it).
 */
const FEATURE_KEY = 'keyword.research';
const PLANS = {
  MAX: { limitValue: 100, isUnlimited: false },
  ROCKET: { limitValue: 100, isUnlimited: false },
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const plans = await queryInterface.sequelize.query(
      'SELECT "planId", code FROM plans WHERE code IN (:codes);',
      {
        replacements: { codes: Object.keys(PLANS) },
        type: Sequelize.QueryTypes.SELECT,
      },
    );

    const now = new Date();
    const rows = plans.map((plan) => ({
      planFeatureId: randomUUID(),
      planId: plan.planId,
      featureKey: FEATURE_KEY,
      valueType: 'limit',
      boolValue: null,
      limitValue: PLANS[plan.code].limitValue,
      isUnlimited: PLANS[plan.code].isUnlimited,
      period: 'monthly',
      metadata: JSON.stringify({}),
      createdAt: now,
      updatedAt: now,
    }));

    if (rows.length) {
      await queryInterface.bulkInsert('plan_features', rows, {
        ignoreDuplicates: true,
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('plan_features', {
      featureKey: FEATURE_KEY,
    });
  },
};
