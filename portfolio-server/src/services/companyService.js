const { Op } = require('sequelize')
const { Company, Recruiter, UserFile, sequelize } = require('../models')
const { COMPANY_UPDATABLE_FIELDS, pickFields } = require('../utils/recruiterCompanyFields')

const syncRecruiterCompanyToKintone = async recruiter => {
	const RecruiterService = require('./recruiterService')
	return await RecruiterService.pushUpdateToKintone(recruiter)
}

const throwKintoneSyncError = failedCount => {
	if (failedCount > 0) {
		const detail = failedCount > 1 ? ` for ${failedCount} recruiter(s)` : ''
		const error = new Error(`Portfolio changes were saved, but synchronization to Kintone failed${detail}.`)
		error.status = 502
		throw error
	}
}

const syncRecruitersToKintone = async recruiters => {
	let failedCount = 0
	for (const recruiter of recruiters) {
		if ((await syncRecruiterCompanyToKintone(recruiter)) === false) {
			failedCount += 1
		}
	}

	throwKintoneSyncError(failedCount)
}

const recruitersInclude = {
	model: Recruiter,
	as: 'recruiters',
	attributes: { exclude: ['password'] },
}

const formatRecruitersWithParent = companyData => {
	if (!companyData) return companyData
	const plain = typeof companyData.toJSON === 'function' ? companyData.toJSON() : { ...companyData }
	const pId = plain.parent_recruiter_id

	if (Array.isArray(plain.recruiters)) {
		plain.recruiters = plain.recruiters.map(r => {
			const recruiterPlain = typeof r.toJSON === 'function' ? r.toJSON() : { ...r }
			return {
				...recruiterPlain,
				isParent: Boolean(pId && recruiterPlain.id === pId),
			}
		})
	}
	return plain
}

class CompanyService {
	/**
	 * Creates a company (Admin only). company_name must be unique.
	 */
	static async createCompany(data) {
		const companyData = pickFields(data, COMPANY_UPDATABLE_FIELDS)
		if (data.isPartner !== undefined) companyData.isPartner = data.isPartner === true

		const existing = await Company.findOne({
			where: { company_name: companyData.company_name },
		})
		if (existing) {
			const error = new Error('Company with this name already exists')
			error.status = 409
			throw error
		}

		return await Company.create(companyData)
	}

	static async getAllCompanies(filter = {}) {
		const where = {}

		if (filter.search && String(filter.search).trim() !== '') {
			const searchValue = String(filter.search).trim()
			where[Op.or] = ['company_name', 'company_description', 'company_Address', 'tagline', 'job_title'].map(column => ({
				[column]: { [Op.iLike]: `%${searchValue}%` },
			}))
		}

		if (filter.isPartner !== undefined) {
			where.isPartner = String(filter.isPartner) === 'true'
		}

		const companies = await Company.findAll({
			where,
			include: [recruitersInclude],
			order: [['company_name', 'ASC']],
		})

		return companies.map(c => formatRecruitersWithParent(c))
	}

	static async getCompanyById(id) {
		const company = await Company.findByPk(id, {
			include: [recruitersInclude],
		})
		if (!company) {
			const error = new Error('Company not found')
			error.status = 404
			throw error
		}
		return formatRecruitersWithParent(company)
	}

	static async resolveCompanyIdForDetails({ companyId, user }) {
		if (companyId) return companyId

		if (user?.userType === 'Recruiter') {
			const recruiter = await Recruiter.findByPk(user.id, {
				attributes: ['id', 'companyId'],
			})
			if (!recruiter?.companyId) {
				const error = new Error('Recruiter is not assigned to a company')
				error.status = 404
				throw error
			}
			return recruiter.companyId
		}

		const error = new Error('companyId query parameter is required')
		error.status = 400
		throw error
	}

	static async getCompanyDetails({ companyId, user }) {
		const resolvedCompanyId = await CompanyService.resolveCompanyIdForDetails({ companyId, user })
		const company = await CompanyService.getCompanyById(resolvedCompanyId)
		const plainCompany = typeof company.toJSON === 'function' ? company.toJSON() : { ...company }
		delete plainCompany.isPartner

		const recruiters = (plainCompany.recruiters || []).map(recruiter => {
			const safe = typeof recruiter.toJSON === 'function' ? recruiter.toJSON() : { ...recruiter }
			delete safe.password
			return {
				...safe,
				isParent: Boolean(plainCompany.parent_recruiter_id && safe.id === plainCompany.parent_recruiter_id),
			}
		})
		const recruiterIds = recruiters.map(recruiter => recruiter.id).filter(Boolean)

		const files = recruiterIds.length
			? await UserFile.findAll({
					where: {
						owner_id: { [Op.in]: recruiterIds },
						owner_type: 'Recruiter',
					},
					order: [['createdAt', 'DESC']],
				})
			: []

		const fileRows = files.map(file => (typeof file.toJSON === 'function' ? file.toJSON() : file))
		const totalSize = fileRows.reduce((sum, file) => sum + (file.file_size || 0), 0)
		const companyPayload = {
			...plainCompany,
			recruiters,
		}

		const primaryRecruiter = recruiters.find(r => r.id === plainCompany.parent_recruiter_id) || recruiters[0] || null

		return {
			...companyPayload,
			company: companyPayload,
			primaryRecruiter,
			recruiter: primaryRecruiter,
			files: fileRows,
			totalSize,
			maxSize: 20 * 1024 * 1024,
		}
	}

	/**
	 * Updates a company profile.
	 * `isAdmin` unlocks admin-only fields (company_name, isPartner, parent_recruiter_id).
	 */
	static async updateCompany(id, data, { isAdmin = false } = {}) {
		const company = await Company.findByPk(id)
		if (!company) {
			const error = new Error('Company not found')
			error.status = 404
			throw error
		}

		const companyData = pickFields(data, COMPANY_UPDATABLE_FIELDS)

		if (!isAdmin) {
			delete companyData.company_name
			delete companyData.isPartner
			delete companyData.parent_recruiter_id
		} else {
			if (companyData.company_name && companyData.company_name !== company.company_name) {
				const duplicate = await Company.findOne({
					where: { company_name: companyData.company_name, id: { [Op.ne]: id } },
				})
				if (duplicate) {
					const error = new Error('Company with this name already exists')
					error.status = 409
					throw error
				}
			}
			if (data.isPartner !== undefined) {
				companyData.isPartner = data.isPartner === true
			}
			if (data.parent_recruiter_id !== undefined) {
				if (data.parent_recruiter_id === null || data.parent_recruiter_id === '') {
					companyData.parent_recruiter_id = null
				} else {
					const targetRecruiterId = Number(data.parent_recruiter_id)
					const cand = await Recruiter.findOne({
						where: { id: targetRecruiterId, companyId: id },
					})
					if (!cand) {
						const error = new Error('The specified parent recruiter does not belong to this company')
						error.status = 400
						throw error
					}
					companyData.parent_recruiter_id = targetRecruiterId
				}
			}
		}

		const companyNameIncluded = companyData.company_name !== undefined
		await company.update(companyData)
		if (companyNameIncluded) {
			const recruiters = await Recruiter.findAll({ where: { companyId: id } })
			await syncRecruitersToKintone(recruiters)
		}
		return await CompanyService.getCompanyById(id)
	}

	/**
	 * Deletes a company (Admin only). Recruiters keep their accounts
	 * (companyId becomes NULL via FK ON DELETE SET NULL).
	 */
	static async deleteCompany(id) {
		let recruitersToSync = []
		let deleted
		await sequelize.transaction(async transaction => {
			const company = await Company.findByPk(id, { transaction })
			if (!company) {
				const error = new Error('Company not found')
				error.status = 404
				throw error
			}

			recruitersToSync = await Recruiter.findAll({
				where: { companyId: id },
				transaction,
			})
			await Recruiter.update({ companyId: null }, { where: { companyId: id }, transaction })
			await company.update({ parent_recruiter_id: null }, { transaction })
			deleted = await Company.destroy({ where: { id }, transaction })
			if (!deleted) {
				const error = new Error('Company not found')
				error.status = 404
				throw error
			}
		})

		for (const recruiter of recruitersToSync) {
			recruiter.companyId = null
			if (typeof recruiter.setDataValue === 'function') {
				recruiter.setDataValue('company', null)
			}
		}
		await syncRecruitersToKintone(recruitersToSync)
		return deleted
	}

	/**
	 * Assigns an existing recruiter to a company (Admin only).
	 * If the company has no parent_recruiter_id, sets the newly assigned recruiter as parent.
	 */
	static async assignRecruiter(companyId, recruiterId) {
		let recruiterToSync
		await sequelize.transaction(async transaction => {
			const company = await Company.findByPk(companyId, { transaction })
			if (!company) {
				const error = new Error('Company not found')
				error.status = 404
				throw error
			}

			const recruiter = await Recruiter.findByPk(recruiterId, { transaction })
			if (!recruiter) {
				const error = new Error('Recruiter not found')
				error.status = 404
				throw error
			}

			if (recruiter.companyId && Number(recruiter.companyId) !== Number(company.id)) {
				const previousCompany = await Company.findByPk(recruiter.companyId, { transaction })
				if (previousCompany && Number(previousCompany.parent_recruiter_id) === Number(recruiter.id)) {
					const remainingRecruiter = await Recruiter.findOne({
						where: { companyId: recruiter.companyId, id: { [Op.ne]: recruiter.id } },
						order: [['createdAt', 'ASC']],
						transaction,
					})
					await previousCompany.update({ parent_recruiter_id: remainingRecruiter ? remainingRecruiter.id : null }, { transaction })
				}
			}

			await recruiter.update({ companyId: company.id }, { transaction })

			if (!company.parent_recruiter_id) {
				await company.update({ parent_recruiter_id: recruiter.id }, { transaction })
			}

			recruiterToSync = recruiter
		})

		throwKintoneSyncError((await syncRecruiterCompanyToKintone(recruiterToSync)) === false ? 1 : 0)
		return await CompanyService.getCompanyById(companyId)
	}

	/**
	 * Unassigns a recruiter from a company (Admin only).
	 * If the unassigned recruiter was the parent_recruiter, reassigns parent to the earliest
	 * remaining recruiter in the company, or null if none remain.
	 */
	static async unassignRecruiter(companyId, recruiterId) {
		let recruiterToSync
		await sequelize.transaction(async transaction => {
			const recruiter = await Recruiter.findOne({
				where: { id: recruiterId, companyId },
				transaction,
			})
			if (!recruiter) {
				const error = new Error('Recruiter not found in this company')
				error.status = 404
				throw error
			}

			await recruiter.update({ companyId: null }, { transaction })

			const company = await Company.findByPk(companyId, { transaction })
			if (company && Number(company.parent_recruiter_id) === Number(recruiterId)) {
				const remaining = await Recruiter.findOne({
					where: { companyId },
					order: [['createdAt', 'ASC']],
					transaction,
				})
				await company.update({ parent_recruiter_id: remaining ? remaining.id : null }, { transaction })
			}

			recruiterToSync = recruiter
		})

		throwKintoneSyncError((await syncRecruiterCompanyToKintone(recruiterToSync)) === false ? 1 : 0)

		return await CompanyService.getCompanyById(companyId)
	}
}

module.exports = CompanyService
