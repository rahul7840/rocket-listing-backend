'use strict';

const { randomUUID } = require('crypto');

/**
 * Pro gets order-level details (meesho.payments.details): the orders inside each
 * payout, which the product profit and returns pages are built from. Max and
 * Rocket already have it (20260919110000), but neither can be bought on the
 * website, so until now no Pro buyer could reach those pages.
 *
 * The backend reads plan_features live, so this takes effect as soon as it runs:
 * the extension already fetches order details whenever the backend allows it.
 * Safe to run again; a row switched off earlier is switched back on.
 *
 * Run only this file on an existing database (db:seed:all re-runs every seeder):
 *   npx sequelize-cli db:seed --seed 20261203100000-seed-pro-payment-details.js
 */
const FEATURE_KEY = 'meesho.payments.details';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const [pro] = await queryInterface.sequelize.query(
      `SELECT "planId" FROM plans WHERE code = 'PRO';`,
      { type: Sequelize.QueryTypes.SELECT },
    );
    if (!pro) return;

    const now = new Date();
    await queryInterface.bulkInsert(
      'plan_features',
      [
        {
          planFeatureId: randomUUID(),
          planId: pro.planId,
          featureKey: FEATURE_KEY,
          valueType: 'boolean',
          boolValue: true,
          limitValue: null,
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
      `UPDATE plan_features SET "boolValue" = true, "updatedAt" = NOW()
       WHERE "featureKey" = :featureKey AND "planId" = :planId AND "boolValue" IS DISTINCT FROM true;`,
      { replacements: { featureKey: FEATURE_KEY, planId: pro.planId } },
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `DELETE FROM plan_features
       WHERE "featureKey" = :featureKey
         AND "planId" IN (SELECT "planId" FROM plans WHERE code = 'PRO');`,
      { replacements: { featureKey: FEATURE_KEY } },
    );
  },
};
