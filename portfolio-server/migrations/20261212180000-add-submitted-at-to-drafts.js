'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.sequelize.transaction(async transaction => {
			await queryInterface.addColumn(
				'Drafts',
				'submitted_at',
				{
					type: Sequelize.DATE,
					allowNull: true,
				},
				{ transaction }
			)

			await queryInterface.sequelize.query(
				`UPDATE "Drafts"
				SET "submitted_at" = "updated_at"
				WHERE status = 'submitted' AND "submitted_at" IS NULL`,
				{ transaction }
			)

			await queryInterface.addIndex('Drafts', ['submitted_at'], {
				name: 'drafts_submitted_at_idx',
				transaction,
			})
		})
	},

	async down(queryInterface) {
		await queryInterface.sequelize.transaction(async transaction => {
			await queryInterface.removeIndex('Drafts', 'drafts_submitted_at_idx', { transaction })
			await queryInterface.removeColumn('Drafts', 'submitted_at', { transaction })
		})
	},
}
