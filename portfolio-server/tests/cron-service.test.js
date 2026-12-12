jest.mock('node-cron', () => ({
	schedule: jest.fn(),
}))

jest.mock('sequelize', () => ({
	Op: {},
}))

jest.mock('../src/models', () => ({
	Draft: {},
	Staff: { findAll: jest.fn() },
	sequelize: {
		query: jest.fn(),
		QueryTypes: { SELECT: 'SELECT' },
	},
}))

jest.mock('../src/utils/emailService', () => ({
	sendBulkEmails: jest.fn(),
}))

jest.mock('../src/services/mailServiceService', () => ({}))

const { Staff, sequelize } = require('../src/models')
const { sendBulkEmails } = require('../src/utils/emailService')
const CronService = require('../src/services/cronService')

describe('Daily draft summary', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	test('uses the previous Tashkent calendar day, including month boundaries', () => {
		const range = CronService.getPreviousTashkentDayRange(new Date('2027-01-01T01:00:00.000Z'))

		expect(range.summaryDate).toBe('2026-12-31')
		expect(range.startOfDay.toISOString()).toBe('2026-12-30T19:00:00.000Z')
		expect(range.endExclusive.toISOString()).toBe('2026-12-31T19:00:00.000Z')
	})

	test('queries a half-open Tashkent day range and labels the email as yesterday', async () => {
		sequelize.query.mockResolvedValue([
			{
				student_id: 'S-100',
				submitted_at: new Date('2026-12-12T10:00:00.000Z'),
			},
		])
		Staff.findAll.mockResolvedValue([{ email: 'staff@example.com' }])
		sendBulkEmails.mockResolvedValue({ total: 1, successful: 1, failed: 0, failedEmails: [] })

		await CronService.sendTodaysDraftsSummary(new Date('2026-12-12T20:00:00.000Z'))

		const [sql, options] = sequelize.query.mock.calls[0]
		expect(sql).toContain('"submitted_at" >= :startOfDay AND "submitted_at" < :endExclusive')
		expect(sql).not.toContain("status = 'submitted'")
		expect(options.replacements.startOfDay.toISOString()).toBe('2026-12-11T19:00:00.000Z')
		expect(options.replacements.endExclusive.toISOString()).toBe('2026-12-12T19:00:00.000Z')
		expect(sendBulkEmails.mock.calls[0][0][0]).toEqual(
			expect.objectContaining({
				subject: expect.stringContaining('昨日提出された学生の情報'),
				text: expect.stringContaining('2026/12/12'),
			})
		)
	})
})
