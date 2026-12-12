jest.mock('../src/models', () => ({
	Draft: {
		findByPk: jest.fn(),
		findOne: jest.fn(),
		create: jest.fn(),
	},
	Student: {
		findOne: jest.fn(),
	},
	Staff: {},
	sequelize: {},
}))

jest.mock('../src/services/settingService', () => ({
	getSetting: jest.fn(),
}))

jest.mock('../src/services/qaService', () => ({}))
jest.mock('../src/utils/storageService', () => ({
	uploadFile: jest.fn(),
	deleteFile: jest.fn(),
}))
jest.mock('../src/utils/uniqueFilename', () => jest.fn())
jest.mock('lodash', () => ({
	isEqual: (left, right) => JSON.stringify(left) === JSON.stringify(right),
}))
jest.mock('sequelize', () => ({
	Op: {},
}))

const { Draft, Student } = require('../src/models')
const SettingsService = require('../src/services/settingService')
const DraftService = require('../src/services/draftService')

describe('Draft submission timestamps', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		SettingsService.getSetting.mockResolvedValue(null)
		Student.findOne.mockResolvedValue(null)
	})

	test('records submitted_at when creating a pending submission', async () => {
		const draft = {
			id: 1,
			student_id: 'S-100',
			version_type: 'draft',
			profile_data: { self_introduction: 'Submitted' },
		}
		Draft.findByPk.mockResolvedValue(draft)
		Draft.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(null)
		Draft.create.mockResolvedValue({ id: 2, status: 'submitted' })

		await DraftService.submitForReview(1)

		const submittedDraft = Draft.create.mock.calls[0][0]
		expect(submittedDraft.submitted_at).toBeInstanceOf(Date)
		expect(submittedDraft.status).toBe('submitted')
	})

	test('refreshes submitted_at when an existing pending draft is resubmitted', async () => {
		const draft = {
			id: 1,
			student_id: 'S-100',
			version_type: 'draft',
			profile_data: { self_introduction: 'Resubmitted' },
		}
		const pendingDraft = {
			submit_count: 1,
			save: jest.fn().mockResolvedValue(true),
		}
		Draft.findByPk.mockResolvedValue(draft)
		Draft.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(pendingDraft)

		await DraftService.submitForReview(1)

		expect(pendingDraft.status).toBe('submitted')
		expect(pendingDraft.submit_count).toBe(2)
		expect(pendingDraft.submitted_at).toBeInstanceOf(Date)
		expect(pendingDraft.save).toHaveBeenCalled()
	})
})
