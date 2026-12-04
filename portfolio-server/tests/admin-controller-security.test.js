jest.mock('../src/services/adminService', () => ({
	createAdmin: jest.fn(),
	getAdminById: jest.fn(),
	updateAdmin: jest.fn(),
}))

jest.mock('../src/services/settingService', () => ({
	getSetting: jest.fn(),
	updateSetting: jest.fn(),
}))

jest.mock('../src/models', () => ({ Student: {} }))

const AdminService = require('../src/services/adminService')
const SettingsService = require('../src/services/settingService')
const AdminController = require('../src/controllers/adminController')

const createAdmin = () => ({
	dataValues: { id: 1, email: 'admin@example.com', password: 'bcrypt-hash' },
	get() {
		return { ...this.dataValues }
	},
})

const createResponse = () => {
	const res = {}
	res.status = jest.fn().mockReturnValue(res)
	res.json = jest.fn().mockReturnValue(res)
	return res
}

describe('Admin response serialization', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		SettingsService.getSetting.mockResolvedValue('setting value')
		SettingsService.updateSetting.mockResolvedValue({
			setting: { dataValues: { value: 'setting value' } },
		})
	})

	test.each(['create', 'getById', 'update'])('%s does not return the password hash', async action => {
		const admin = createAdmin()
		AdminService.createAdmin.mockResolvedValue(admin)
		AdminService.getAdminById.mockResolvedValue(admin)
		AdminService.updateAdmin.mockResolvedValue(admin)
		const res = createResponse()

		await AdminController[action]({ body: {}, params: { id: '1' } }, res)

		expect(res.status).toHaveBeenCalledWith(action === 'create' ? 201 : 200)
		expect(res.json.mock.calls[0][0]).not.toHaveProperty('password')
	})
})
