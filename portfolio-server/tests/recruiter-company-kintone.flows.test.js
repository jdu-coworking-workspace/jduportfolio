jest.mock('../src/models', () => ({
	Recruiter: {
		findByPk: jest.fn(),
		findAll: jest.fn(),
		create: jest.fn(),
		findOne: jest.fn(),
		destroy: jest.fn(),
		update: jest.fn(),
	},
	Company: {
		findByPk: jest.fn(),
		findOne: jest.fn(),
		findOrCreate: jest.fn(),
		update: jest.fn(),
		create: jest.fn(),
		destroy: jest.fn(),
	},
	sequelize: {
		transaction: jest.fn(),
	},
}))

jest.mock('../src/services/kintoneService', () => ({
	createRecord: jest.fn(),
	updateRecord: jest.fn(),
	deleteRecord: jest.fn(),
}))

jest.mock('../src/utils/recruiterKintoneMapper', () => ({
	toKintoneRecord: jest.fn(),
	extractKintoneId: jest.fn(),
}))

jest.mock('../src/utils/emailToRecruiter', () => ({
	sendRecruiterWelcomeEmail: jest.fn(),
	formatRecruiterWelcomeEmail: jest.fn(),
}))

jest.mock('generate-password', () => ({
	generate: jest.fn(),
}))

const { Recruiter, Company, sequelize } = require('../src/models')
const KintoneService = require('../src/services/kintoneService')
const { toKintoneRecord, extractKintoneId } = require('../src/utils/recruiterKintoneMapper')
const { sendRecruiterWelcomeEmail } = require('../src/utils/emailToRecruiter')
const generatePassword = require('generate-password')

const RecruiterService = require('../src/services/recruiterService')
const RecruiterController = require('../src/controllers/recruiterController')
const CompanyService = require('../src/services/companyService')

const createRes = () => {
	const res = {}
	res.status = jest.fn().mockReturnValue(res)
	res.json = jest.fn().mockReturnValue(res)
	res.send = jest.fn().mockReturnValue(res)
	return res
}

describe('Recruiter/Company/Kintone main flows', () => {
	let originalNodeEnv

	beforeEach(() => {
		jest.clearAllMocks()
		jest.restoreAllMocks()
		originalNodeEnv = process.env.NODE_ENV
		sequelize.transaction.mockImplementation(async callback => callback({ id: 'tx-1' }))
	})

	afterEach(() => {
		process.env.NODE_ENV = originalNodeEnv
	})

	test('Admin can create Company and linked Recruiter (Kintone-first)', async () => {
		process.env.NODE_ENV = 'production'
		const createdCompany = { id: 10, company_name: 'Alpha LLC' }
		const createdRecruiter = { id: 99, setDataValue: jest.fn() }

		Company.findOne.mockResolvedValueOnce(null)
		Company.create.mockResolvedValueOnce(createdCompany)
		const company = await CompanyService.createCompany({ company_name: 'Alpha LLC' })

		expect(company).toEqual(createdCompany)
		expect(Company.create).toHaveBeenCalledWith({ company_name: 'Alpha LLC' })

		Company.findByPk.mockResolvedValueOnce(createdCompany)
		toKintoneRecord.mockReturnValue({ recruiterEmail: { value: 'new@alpha.uz' } })
		extractKintoneId.mockReturnValue('501')
		KintoneService.createRecord.mockResolvedValue({ id: '501' })
		Recruiter.create.mockResolvedValue(createdRecruiter)

		await RecruiterService.createRecruiterViaWeb({
			email: 'new@alpha.uz',
			first_name: 'Ali',
			last_name: 'Valiyev',
			companyId: 10,
		})

		expect(KintoneService.createRecord).toHaveBeenCalledWith('recruiters', { recruiterEmail: { value: 'new@alpha.uz' } })
		expect(Recruiter.create).toHaveBeenCalledWith(
			expect.objectContaining({
				companyId: 10,
				kintone_id: '501',
			}),
			expect.any(Object)
		)
	})

	test('Admin can create Recruiter without company (companyId: null)', async () => {
		process.env.NODE_ENV = 'production'
		const createdRecruiter = { id: 101, setDataValue: jest.fn() }
		toKintoneRecord.mockReturnValue({ recruiterEmail: { value: 'solo@example.com' } })
		extractKintoneId.mockReturnValue('502')
		KintoneService.createRecord.mockResolvedValue({ id: '502' })
		Recruiter.create.mockResolvedValue(createdRecruiter)

		const result = await RecruiterService.createRecruiterViaWeb({
			email: 'solo@example.com',
			first_name: 'Solo',
			last_name: 'Recruiter',
		})

		expect(KintoneService.createRecord).toHaveBeenCalledWith('recruiters', { recruiterEmail: { value: 'solo@example.com' } })
		expect(Recruiter.create).toHaveBeenCalledWith(
			expect.objectContaining({
				companyId: null,
				kintone_id: '502',
			}),
			expect.any(Object)
		)
		expect(result).toBe(createdRecruiter)
	})

	test('Admin can create Recruiter with inline new Company and become parent recruiter', async () => {
		process.env.NODE_ENV = 'production'
		const newCompany = { id: 35, company_name: 'BrandNew Co', parent_recruiter_id: null, update: jest.fn().mockResolvedValue(true) }
		const createdRecruiter = { id: 102, setDataValue: jest.fn() }
		Company.findOrCreate.mockResolvedValueOnce([newCompany, true])
		Company.findByPk.mockResolvedValueOnce(newCompany)
		Company.update.mockResolvedValue([1])
		toKintoneRecord.mockReturnValue({ recruiterEmail: { value: 'founder@brandnew.jp' } })
		extractKintoneId.mockReturnValue('503')
		KintoneService.createRecord.mockResolvedValue({ id: '503' })
		Recruiter.create.mockResolvedValue(createdRecruiter)

		await RecruiterService.createRecruiterViaWeb({
			email: 'founder@brandnew.jp',
			first_name: 'Founder',
			last_name: 'San',
			company_name: 'BrandNew Co',
			company_representative: 'President San',
			isPartner: true,
		})

		expect(Company.findOrCreate).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { company_name: 'BrandNew Co' },
				defaults: expect.objectContaining({
					company_name: 'BrandNew Co',
					company_representative: 'President San',
					isPartner: true,
				}),
			})
		)
		expect(Recruiter.create).toHaveBeenCalledWith(
			expect.objectContaining({
				companyId: 35,
				kintone_id: '503',
			}),
			expect.any(Object)
		)
	})

	test('Assigning recruiter to company sets parent_recruiter_id if none exists', async () => {
		const company = { id: 50, parent_recruiter_id: null, update: jest.fn().mockResolvedValue(true) }
		const recruiter = { id: 205, update: jest.fn().mockResolvedValue(true) }
		Company.findByPk.mockResolvedValue(company)
		Recruiter.findByPk.mockResolvedValue(recruiter)
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(null)

		await CompanyService.assignRecruiter(50, 205)

		expect(recruiter.update).toHaveBeenCalledWith({ companyId: 50 }, expect.any(Object))
		expect(company.update).toHaveBeenCalledWith({ parent_recruiter_id: 205 }, expect.any(Object))
		expect(pushSpy).toHaveBeenCalledWith(recruiter)
	})

	test('Unassigning parent recruiter promotes next recruiter in company', async () => {
		const recruiterToUnassign = { id: 205, companyId: 50, update: jest.fn().mockResolvedValue(true) }
		const nextRecruiter = { id: 206, companyId: 50 }
		const company = { id: 50, parent_recruiter_id: 205, update: jest.fn().mockResolvedValue(true) }
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(null)

		Recruiter.findOne
			.mockResolvedValueOnce(recruiterToUnassign) // for finding recruiter to unassign
			.mockResolvedValueOnce(nextRecruiter) // for finding next remaining recruiter
		Company.findByPk.mockResolvedValue(company)

		await CompanyService.unassignRecruiter(50, 205)

		expect(recruiterToUnassign.update).toHaveBeenCalledWith({ companyId: null }, expect.any(Object))
		expect(company.update).toHaveBeenCalledWith({ parent_recruiter_id: 206 }, expect.any(Object))
		expect(pushSpy).toHaveBeenCalledWith(recruiterToUnassign)
	})

	test('Reassigning a parent recruiter updates the previous company parent', async () => {
		const previousCompany = { id: 40, parent_recruiter_id: 205, update: jest.fn().mockResolvedValue(true) }
		const newCompany = { id: 50, parent_recruiter_id: null, update: jest.fn().mockResolvedValue(true) }
		const recruiter = { id: 205, companyId: 40, update: jest.fn().mockResolvedValue(true) }
		const remainingRecruiter = { id: 206 }
		Company.findByPk.mockImplementation(id => Promise.resolve(id === 40 ? previousCompany : newCompany))
		Recruiter.findByPk.mockResolvedValue(recruiter)
		Recruiter.findOne.mockResolvedValue(remainingRecruiter)
		jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(null)

		await CompanyService.assignRecruiter(50, 205)

		expect(Recruiter.findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { companyId: 40, id: expect.any(Object) }, transaction: expect.any(Object) }))
		expect(previousCompany.update).toHaveBeenCalledWith({ parent_recruiter_id: 206 }, expect.any(Object))
		expect(recruiter.update).toHaveBeenCalledWith({ companyId: 50 }, expect.any(Object))
	})

	test('Kintone sync failures are surfaced after persisting the Portfolio assignment', async () => {
		const company = { id: 50, parent_recruiter_id: null, update: jest.fn().mockResolvedValue(true) }
		const recruiter = { id: 205, update: jest.fn().mockResolvedValue(true) }
		Company.findByPk.mockResolvedValue(company)
		Recruiter.findByPk.mockResolvedValue(recruiter)
		jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(false)

		await expect(CompanyService.assignRecruiter(50, 205)).rejects.toMatchObject({ status: 502 })
		expect(recruiter.update).toHaveBeenCalledWith({ companyId: 50 }, expect.any(Object))
	})

	test('Renaming a company mirrors its new name to every assigned recruiter', async () => {
		const company = {
			id: 50,
			company_name: 'Old Name',
			update: jest.fn().mockImplementation(async data => Object.assign(company, data)),
		}
		const recruiters = [
			{ id: 205, companyId: 50, kintone_id: '905' },
			{ id: 206, companyId: 50, kintone_id: '906' },
		]
		Company.findByPk.mockResolvedValue(company)
		Company.findOne.mockResolvedValue(null)
		Recruiter.findAll.mockResolvedValue(recruiters)
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(true)

		await CompanyService.updateCompany(50, { company_name: 'New Name' }, { isAdmin: true })

		expect(Recruiter.findAll).toHaveBeenCalledWith({ where: { companyId: 50 } })
		expect(pushSpy).toHaveBeenCalledTimes(2)
		expect(pushSpy).toHaveBeenNthCalledWith(1, recruiters[0])
		expect(pushSpy).toHaveBeenNthCalledWith(2, recruiters[1])
	})

	test('Deleting a company unassigns its recruiters and clears their Kintone company', async () => {
		const company = { id: 50, update: jest.fn().mockResolvedValue(true) }
		const recruiters = [
			{ id: 205, companyId: 50, kintone_id: '905', setDataValue: jest.fn() },
			{ id: 206, companyId: 50, kintone_id: '906', setDataValue: jest.fn() },
		]
		Company.findByPk.mockResolvedValue(company)
		Company.destroy.mockResolvedValue(1)
		Recruiter.findAll.mockResolvedValue(recruiters)
		Recruiter.update.mockResolvedValue([2])
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(true)

		await CompanyService.deleteCompany(50)

		expect(Recruiter.update).toHaveBeenCalledWith({ companyId: null }, expect.objectContaining({ where: { companyId: 50 }, transaction: expect.any(Object) }))
		expect(recruiters.map(recruiter => recruiter.companyId)).toEqual([null, null])
		expect(recruiters[0].setDataValue).toHaveBeenCalledWith('company', null)
		expect(pushSpy).toHaveBeenCalledTimes(2)
	})

	test('Webhook ADD_RECORD flow can create recruiter with company resolved via findOrCreate', async () => {
		const foundOrCreatedCompany = { id: 20, company_name: 'Webhook Co' }
		const createdRecruiter = { id: 300, companyId: 20, setDataValue: jest.fn() }

		Company.findOrCreate.mockResolvedValueOnce([foundOrCreatedCompany, true])
		Recruiter.create.mockResolvedValueOnce(createdRecruiter)

		await RecruiterService.createRecruiter({
			email: 'hook@co.uz',
			password: 'Plain1234',
			first_name: 'Web',
			last_name: 'Hook',
			kintone_id: '9001',
			company_name: 'Webhook Co',
		})

		expect(Company.findOrCreate).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { company_name: 'Webhook Co' },
				defaults: { company_name: 'Webhook Co' },
			})
		)
		expect(Recruiter.create).toHaveBeenCalledWith(
			expect.objectContaining({
				companyId: 20,
			}),
			expect.any(Object)
		)
	})

	test('Webhook ADD_RECORD is idempotent when kintone_id already exists', async () => {
		const existingRecruiter = { id: 7, kintone_id: '777' }
		jest.spyOn(RecruiterService, 'findByKintoneId').mockResolvedValue(existingRecruiter)
		const createSpy = jest.spyOn(RecruiterService, 'createRecruiter')

		const req = {
			body: {
				type: 'ADD_RECORD',
				record: {
					$id: { value: '777' },
					recruiterEmail: { value: 'exists@example.com' },
				},
			},
		}
		const res = createRes()

		await RecruiterController.webhookHandler(req, res)

		expect(res.status).toHaveBeenCalledWith(200)
		expect(createSpy).not.toHaveBeenCalled()
	})

	test('Webhook ADD_RECORD creates recruiter and forwards company_name', async () => {
		jest.spyOn(RecruiterService, 'findByKintoneId').mockResolvedValue(null)
		const createdRecruiter = {
			id: 55,
			email: 'new@hook.uz',
			first_name: 'New',
			last_name: 'Recruiter',
		}
		const createSpy = jest.spyOn(RecruiterService, 'createRecruiter').mockResolvedValue(createdRecruiter)
		generatePassword.generate.mockReturnValue('GeneratedPass1')
		sendRecruiterWelcomeEmail.mockResolvedValue(undefined)

		const req = {
			body: {
				type: 'ADD_RECORD',
				record: {
					$id: { value: '1234' },
					recruiterEmail: { value: 'new@hook.uz' },
					recruiterFirstName: { value: 'New' },
					recruiterLastName: { value: 'Recruiter' },
					recruiterPhone: { value: '+998901234567' },
					recruiterCompany: { value: 'Hooked Company' },
				},
			},
		}
		const res = createRes()

		await RecruiterController.webhookHandler(req, res)

		expect(createSpy).toHaveBeenCalledWith(
			expect.objectContaining({
				kintone_id: '1234',
				company_name: 'Hooked Company',
			})
		)
		expect(res.status).toHaveBeenCalledWith(201)
	})

	test('Recruiter can update personal + company info including company_name and triggers pushUpdateToKintone', async () => {
		const recruiter = {
			id: 1,
			companyId: 42,
			kintone_id: '900',
			password: 'hashed',
			update: jest.fn().mockResolvedValue(true),
		}
		Recruiter.findByPk.mockResolvedValue(recruiter)
		Company.findByPk.mockResolvedValue({ id: 42, company_name: 'Old Name' })
		Company.findOne.mockResolvedValue(null)
		Company.update.mockResolvedValue([1])
		const freshRecruiter = { id: 1, kintone_id: '900', company: { id: 42, company_name: 'New Name' } }
		jest.spyOn(RecruiterService, 'getRecruiterById').mockResolvedValue(freshRecruiter)
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(undefined)

		await RecruiterService.updateRecruiter(1, {
			first_name: 'UpdatedName',
			company: {
				company_name: 'New Name',
				company_description: 'Updated description',
			},
		})

		expect(Company.update).toHaveBeenCalledWith(
			expect.objectContaining({
				company_name: 'New Name',
				company_description: 'Updated description',
			}),
			expect.objectContaining({ where: { id: 42 } })
		)
		expect(pushSpy).toHaveBeenCalledWith(freshRecruiter)
	})

	test('Company-name-only changes are mirrored to Kintone', async () => {
		const recruiter = {
			id: 8,
			companyId: 42,
			kintone_id: '908',
			update: jest.fn().mockResolvedValue(true),
		}
		Recruiter.findByPk.mockResolvedValue(recruiter)
		Company.findByPk.mockResolvedValue({ id: 42, company_name: 'Old Name' })
		Company.findOne.mockResolvedValue(null)
		Company.update.mockResolvedValue([1])
		const freshRecruiter = { id: 8, kintone_id: '908', company: { id: 42, company_name: 'New Name' } }
		jest.spyOn(RecruiterService, 'getRecruiterById').mockResolvedValue(freshRecruiter)
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(true)

		await RecruiterService.updateRecruiter(8, { company: { company_name: 'New Name' } })

		expect(pushSpy).toHaveBeenCalledWith(freshRecruiter)
	})

	test('Kintone webhook cannot override the Portfolio company assignment', async () => {
		const recruiter = {
			id: 12,
			kintone_id: '912',
			companyId: 50,
			update: jest.fn().mockResolvedValue(true),
		}
		Recruiter.findOne.mockResolvedValue(recruiter)
		Company.findByPk.mockResolvedValue({ id: 50, company_name: 'Portfolio Company' })
		const freshRecruiter = { id: 12, kintone_id: '912', companyId: 50, company: { company_name: 'Portfolio Company' } }
		jest.spyOn(RecruiterService, 'getRecruiterById').mockResolvedValue(freshRecruiter)
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(true)

		await RecruiterService.updateRecruiterByKintoneId('912', {
			first_name: 'Updated',
			company_name: 'Stale Kintone Company',
		})

		expect(recruiter.update).toHaveBeenCalledWith({ first_name: 'Updated' }, expect.any(Object))
		expect(recruiter.companyId).toBe(50)
		expect(pushSpy).toHaveBeenCalledWith(freshRecruiter)
	})

	test('Kintone unassigned placeholder does not change or re-sync a Portfolio unassignment', async () => {
		const recruiter = {
			id: 13,
			kintone_id: '913',
			companyId: null,
			update: jest.fn().mockResolvedValue(true),
		}
		Recruiter.findOne.mockResolvedValue(recruiter)
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(true)

		await RecruiterService.updateRecruiterByKintoneId('913', {
			company_name: '-',
		})

		expect(recruiter.update).toHaveBeenCalledWith({}, expect.any(Object))
		expect(recruiter.companyId).toBeNull()
		expect(pushSpy).not.toHaveBeenCalled()
	})

	test('Recruiter cannot change isPartner through updateRecruiter', async () => {
		const recruiter = {
			id: 2,
			companyId: 11,
			kintone_id: null,
			update: jest.fn().mockResolvedValue(true),
		}
		Recruiter.findByPk.mockResolvedValue(recruiter)
		Company.update.mockResolvedValue([1])
		jest.spyOn(RecruiterService, 'getRecruiterById').mockResolvedValue({ id: 2, company: { id: 11 } })
		const pushSpy = jest.spyOn(RecruiterService, 'pushUpdateToKintone').mockResolvedValue(undefined)

		await RecruiterService.updateRecruiter(2, {
			company: {
				isPartner: true,
				company_description: 'Only this should be updated',
			},
		})

		expect(Company.update).toHaveBeenCalledWith(
			expect.objectContaining({
				company_description: 'Only this should be updated',
			}),
			expect.any(Object)
		)
		expect(Company.update.mock.calls[0][0]).not.toHaveProperty('isPartner')
		expect(pushSpy).not.toHaveBeenCalled()
	})

	test('Changing company_name to an existing one returns 409 conflict', async () => {
		const recruiter = {
			id: 3,
			companyId: 70,
			kintone_id: null,
			update: jest.fn().mockResolvedValue(true),
		}
		Recruiter.findByPk.mockResolvedValue(recruiter)
		Company.findByPk.mockResolvedValue({ id: 70, company_name: 'Current Co' })
		Company.findOne.mockResolvedValue({ id: 71, company_name: 'Existing Co' })

		await expect(
			RecruiterService.updateRecruiter(3, {
				company: {
					company_name: 'Existing Co',
				},
			})
		).rejects.toMatchObject({
			message: 'Company with this name already exists',
			status: 409,
		})

		expect(sequelize.transaction).not.toHaveBeenCalled()
		expect(Company.update).not.toHaveBeenCalled()
	})
})
