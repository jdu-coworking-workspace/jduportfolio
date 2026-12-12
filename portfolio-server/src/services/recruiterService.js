const { Op } = require('sequelize')
const bcrypt = require('bcrypt')
const { Recruiter, Company, sequelize } = require('../models')
const { formatRecruiterWelcomeEmail } = require('../utils/emailToRecruiter')
const generatePassword = require('generate-password')
const { RECRUITER_UPDATABLE_FIELDS, COMPANY_UPDATABLE_FIELDS, pickFields } = require('../utils/recruiterCompanyFields')

// Recruiter columns searched by the list endpoint
const RECRUITER_SEARCH_COLUMNS = ['email', 'first_name', 'last_name', 'phone']

// Company columns searched by the list endpoint (via the joined company)
const COMPANY_SEARCH_COLUMNS = ['company_name', 'company_description', 'company_Address', 'tagline', 'company_website', 'company_representative', 'job_title', 'job_description', 'employment_type', 'work_location']

const companyInclude = (attributes = null) => ({
	model: Company,
	as: 'company',
	...(attributes ? { attributes } : {}),
})

const normalizeCompanyName = companyName => {
	const normalized = String(companyName ?? '').trim()
	return normalized && normalized !== '-' && normalized !== '未設定' ? normalized : null
}

const createKintoneSyncError = () => {
	const error = new Error('Recruiter changes were saved in Portfolio, but synchronization to Kintone failed.')
	error.status = 502
	return error
}

class RecruiterService {
	/**
	 * Finds an existing company or creates a new one.
	 * Accepts either a companyId (must exist) or a company_name (findOrCreate).
	 *
	 * NOTE: isPartner is NOT set here. It is an admin-controlled, company-level
	 * flag managed exclusively via CompanyService (PUT /api/companies/:id).
	 * New companies default to isPartner=false (model default); the Kintone
	 * webhook never overwrites an admin's isPartner decision.
	 */
	static async resolveCompany({ companyId, company_name, company_representative, isPartner }, transaction = null) {
		if (companyId) {
			const company = await Company.findByPk(companyId, { transaction })
			if (!company) {
				const error = new Error(`Company with id ${companyId} not found`)
				error.status = 404
				throw error
			}
			return company
		}

		if (!company_name || !String(company_name).trim() || String(company_name).trim() === '-' || String(company_name).trim() === '未設定') {
			return null
		}

		const name = String(company_name).trim()
		const defaults = { company_name: name }
		if (company_representative !== undefined && company_representative !== null) {
			defaults.company_representative = String(company_representative).trim()
		}
		if (isPartner !== undefined && isPartner !== null) {
			defaults.isPartner = isPartner === true || isPartner === 'true'
		}

		const [company] = await Company.findOrCreate({
			where: { company_name: name },
			defaults,
			transaction,
		})

		return company
	}

	/**
	 * DB-ONLY create. Links to a company by companyId or company_name
	 * (find-or-create). Used by the Kintone webhook / bulk-sync inbound path.
	 * Does NOT push anything back to Kintone (that would create an echo loop).
	 */
	static async createRecruiter(recruiterData) {
		const { companyId, company_name, company_representative, isPartner, ...personal } = recruiterData

		return await sequelize.transaction(async transaction => {
			const company = await RecruiterService.resolveCompany({ companyId, company_name, company_representative, isPartner }, transaction)

			const newRecruiter = await Recruiter.create(
				{
					...personal,
					companyId: company ? company.id : null,
				},
				{ transaction }
			)

			if (company && !company.parent_recruiter_id) {
				await Company.update({ parent_recruiter_id: newRecruiter.id }, { where: { id: company.id }, transaction })
				company.parent_recruiter_id = newRecruiter.id
			}

			newRecruiter.setDataValue('company', company)
			return newRecruiter
		})
	}

	/**
	 * WEB (admin) create — Kintone-first.
	 *
	 * Flow:
	 *   1. Resolve company (optional: companyId or inline company_name).
	 *   2. Create the record in Kintone first and read back its id.
	 *   3. Create the DB recruiter with kintone_id already set.
	 *   4. If company has no parent_recruiter_id, sets the new recruiter as parent.
	 *
	 * The echo ADD_RECORD webhook that Kintone fires afterwards is absorbed by
	 * the idempotency guard in the webhook handler (skips existing kintone_id).
	 *
	 * @param {object} recruiterData - personal fields + optional company fields
	 * @returns {Promise<Recruiter>}
	 */
	static async createRecruiterViaWeb(recruiterData) {
		const isProduction = process.env.NODE_ENV === 'production'

		const { companyId, company_name, company_representative, isPartner, ...personal } = recruiterData

		// 1. Resolve company if provided (either companyId or company_name or neither)
		let company = null
		if (companyId || (company_name && String(company_name).trim())) {
			company = await RecruiterService.resolveCompany({ companyId, company_name, company_representative, isPartner })
		}

		// 2. Kintone-first (ONLY in production)
		// In development/staging, skip Kintone to avoid polluting the real Kintone database.
		let kintoneId = null
		if (isProduction) {
			const KintoneService = require('./kintoneService')
			const { toKintoneRecord, extractKintoneId } = require('../utils/recruiterKintoneMapper')
			try {
				const kintonePayload = toKintoneRecord(personal, company)
				const kintoneResp = await KintoneService.createRecord('recruiters', kintonePayload)
				kintoneId = extractKintoneId(kintoneResp)
				if (!kintoneId) {
					throw new Error('Kintone did not return a record id')
				}
			} catch (error) {
				const kintoneMsg = error.response?.data?.message || error.message
				const kintoneErrors = error.response?.data?.errors ? JSON.stringify(error.response.data.errors) : ''
				console.error('[RECRUITER][createViaWeb] Kintone create failed:', kintoneMsg, kintoneErrors)
				const detail = kintoneErrors ? `${kintoneMsg} (${kintoneErrors})` : kintoneMsg
				const wrapped = new Error(`Failed to create recruiter in Kintone: ${detail}`)
				wrapped.status = 502
				wrapped.cause = error
				throw wrapped
			}
		} else {
			console.log('[RECRUITER][createViaWeb] Skipping Kintone create — NODE_ENV is not "production".')
		}

		// 3. DB create
		try {
			const newRecruiter = await sequelize.transaction(async transaction => {
				const created = await Recruiter.create(
					{
						...personal,
						companyId: company ? company.id : null,
						// kintone_id is null in dev (no Kintone record was created)
						...(kintoneId ? { kintone_id: String(kintoneId) } : {}),
					},
					{ transaction }
				)

				if (company) {
					const freshCompany = await Company.findByPk(company.id, { transaction })
					if (freshCompany && !freshCompany.parent_recruiter_id) {
						await freshCompany.update({ parent_recruiter_id: created.id }, { transaction })
						company.parent_recruiter_id = created.id
					}
				}

				created.setDataValue('company', company)
				return created
			})
			return newRecruiter
		} catch (error) {
			if (kintoneId) {
				// Race: the ADD_RECORD echo webhook may have created the row first.
				// If a recruiter with this kintone_id now exists, treat as success.
				const raced = await RecruiterService.findByKintoneId(kintoneId)
				if (raced) {
					console.warn(`[RECRUITER][createViaWeb] DB row already created by webhook echo for kintone_id ${kintoneId}`)
					raced.setDataValue('company', company)
					return raced
				}
				// Genuine DB failure after Kintone succeeded → the orphaned Kintone
				// record will be reconciled into our DB by the next scheduled sync.
				console.error(`[RECRUITER][createViaWeb] DB create failed after Kintone id ${kintoneId}:`, error.message)
			}
			throw error
		}
	}

	/**
	 * Idempotency guard for the inbound ADD_RECORD webhook: returns the
	 * existing recruiter if one already has this kintone_id (e.g. the echo of
	 * a web-initiated create), otherwise null.
	 */
	static async findByKintoneId(kintoneId) {
		if (!kintoneId) return null
		return await Recruiter.findOne({ where: { kintone_id: String(kintoneId) } })
	}

	// Service method to retrieve all recruiters (with their company)
	static async getAllRecruiters(filter) {
		try {
			// Ensure filter is a valid object
			if (!filter || typeof filter !== 'object') {
				filter = {}
			}

			const andConditions = []

			// Handle search across recruiter + company columns
			if (filter.search && String(filter.search).trim() !== '') {
				const searchValue = String(filter.search).trim()

				const orConditions = [
					...RECRUITER_SEARCH_COLUMNS.map(column => ({
						[column]: { [Op.iLike]: `%${searchValue}%` },
					})),
					...COMPANY_SEARCH_COLUMNS.map(column => ({
						[`$company.${column}$`]: { [Op.iLike]: `%${searchValue}%` },
					})),
				]

				andConditions.push({ [Op.or]: orConditions })
			}

			// Handle other filters
			Object.keys(filter).forEach(key => {
				if (key !== 'search' && filter[key]) {
					const columnKey = COMPANY_UPDATABLE_FIELDS.includes(key) || key === 'isPartner' ? `$company.${key}$` : key

					if (Array.isArray(filter[key])) {
						andConditions.push({
							[columnKey]: { [Op.in]: filter[key] },
						})
					} else if (typeof filter[key] === 'string') {
						andConditions.push({
							[columnKey]: { [Op.iLike]: `%${filter[key]}%` },
						})
					} else {
						andConditions.push({
							[columnKey]: filter[key],
						})
					}
				}
			})

			const recruiters = await Recruiter.findAll({
				attributes: { exclude: ['password'] },
				where: { [Op.and]: andConditions },
				include: [
					{
						...companyInclude(),
						attributes: { exclude: ['isPartner'] },
					},
				],
				order: [
					['first_name', 'ASC'],
					['last_name', 'ASC'],
				],
				subQuery: false,
			})

			return recruiters.map(r => {
				const plain = typeof r.toJSON === 'function' ? r.toJSON() : { ...r }

				plain.isParent = Boolean(plain.company && plain.company.parent_recruiter_id && plain.company.parent_recruiter_id === plain.id)

				return plain
			})
		} catch (error) {
			console.error('Error in getAllRecruiters service:', error.message, error.stack)

			return []
		}
	}

	// Service method to retrieve a recruiter by ID (with company profile)
	static async getRecruiterById(recruiterId, password = false, isSelf = false) {
		try {
			let excluded = ['createdAt', 'updatedAt']
			if (!password) {
				excluded.push('password')
			}

			const recruiter = await Recruiter.findOne({
				where: { id: recruiterId },
				attributes: { exclude: excluded },
				include: [companyInclude()],
			})
			if (!recruiter) {
				throw new Error('Recruiter not found')
			}

			// For public GET by ID, hide recruiters of partner companies
			// BUT allow self-access regardless of partner status
			if (!password && !isSelf && recruiter.company && recruiter.company.isPartner) {
				throw new Error('Recruiter not found')
			}

			const plain = typeof recruiter.toJSON === 'function' ? recruiter.toJSON() : { ...recruiter }
			plain.isParent = Boolean(plain.company && plain.company.parent_recruiter_id && plain.company.parent_recruiter_id === plain.id)

			// Keep old behavior: isPartner is not exposed in API responses
			if (plain.company) {
				delete plain.company.isPartner
			}

			return plain
		} catch (error) {
			throw error
		}
	}

	static async getRecruiterByIdWithPassword(recruiterId) {
		try {
			const recruiter = await Recruiter.findByPk(recruiterId, {
				include: [companyInclude()],
			})
			if (!recruiter) {
				throw new Error('Recruiter not found')
			}
			return recruiter
		} catch (error) {
			throw error
		}
	}

	/**
	 * Updates a recruiter's personal fields and (optionally) its company's
	 * profile fields.
	 *
	 * `data` shape:
	 *   { ...personalFields, company: { ...companyFields } }
	 *
	 * Any recruiter belonging to the same company may edit the company profile
	 * (business rule: colleagues share and co-edit the company page).
	 * company_name / isPartner are NOT updatable here (admin-only, via CompanyService).
	 */
	static async updateRecruiter(id, data) {
		try {
			const recruiter = await Recruiter.findByPk(id)
			if (!recruiter) {
				throw new Error('Recruiter not found')
			}

			const personalData = pickFields(data, RECRUITER_UPDATABLE_FIELDS)

			// Handle password separately with verification
			if (data.currentPassword && data.password) {
				const isValidPassword = await bcrypt.compare(data.currentPassword, recruiter.password)
				if (!isValidPassword) {
					throw new Error('Current password is incorrect')
				}
				// Plain password: the model's beforeUpdate hook hashes it
				personalData.password = data.password
			} else if (data.password && !data.currentPassword) {
				// Direct password update (for admin or initial setup)
				personalData.password = data.password
			}

			// Company profile update (nested `company` object)
			const companyData = pickFields(data.company, COMPANY_UPDATABLE_FIELDS)
			delete companyData.isPartner

			if (companyData.company_name !== undefined) {
				if (!recruiter.companyId) {
					throw new Error('Recruiter has no company assigned — cannot update company profile')
				}

				const currentCompany = await Company.findByPk(recruiter.companyId)
				if (!currentCompany) {
					const error = new Error('Company not found')
					error.status = 404
					throw error
				}

				const nextCompanyName = String(companyData.company_name).trim()
				companyData.company_name = nextCompanyName

				if (nextCompanyName !== currentCompany.company_name) {
					const duplicate = await Company.findOne({
						where: {
							company_name: nextCompanyName,
							id: { [Op.ne]: currentCompany.id },
						},
					})
					if (duplicate) {
						const error = new Error('Company with this name already exists')
						error.status = 409
						throw error
					}
				}
			}

			// Did any Kintone-mirrored personal field change?
			const kintoneRelevant = ['email', 'first_name', 'last_name', 'phone']
			const personalChanged = kintoneRelevant.some(f => personalData[f] !== undefined)
			const companyNameChanged = companyData.company_name !== undefined

			await sequelize.transaction(async transaction => {
				await recruiter.update(personalData, { transaction })

				if (Object.keys(companyData).length > 0) {
					if (!recruiter.companyId) {
						throw new Error('Recruiter has no company assigned — cannot update company profile')
					}
					await Company.update(companyData, {
						where: { id: recruiter.companyId },
						transaction,
					})
				}
			})

			// Return fresh state with company included
			const fresh = await RecruiterService.getRecruiterById(id, false, true)

			// Mirror mapped personal/company-name changes to Kintone (web path only).
			// The webhook path (updateRecruiterByKintoneId) never calls this, so
			// the Kintone echo cannot loop back into another push.
			if ((personalChanged || companyNameChanged) && recruiter.kintone_id) {
				const synced = await RecruiterService.pushUpdateToKintone(fresh)
				if (synced === false) {
					throw createKintoneSyncError()
				}
			}

			return fresh
		} catch (error) {
			console.error('Update recruiter error:', error)
			throw error
		}
	}

	/**
	 * Push a recruiter's mapped fields to Kintone. Returns false on failure so
	 * callers can report that the Portfolio update was saved but not mirrored.
	 * Only runs in production to prevent polluting Kintone during local development.
	 */
	static async pushUpdateToKintone(recruiter) {
		if (process.env.NODE_ENV !== 'production') {
			console.log(`[RECRUITER][pushUpdateToKintone] Skipping Kintone update — NODE_ENV is not "production".`)
			return null
		}
		if (!recruiter?.kintone_id) {
			return null
		}
		try {
			const KintoneService = require('./kintoneService')
			const { toKintoneRecord } = require('../utils/recruiterKintoneMapper')
			const company = recruiter.companyId ? await Company.findByPk(recruiter.companyId) : null
			const payload = toKintoneRecord(recruiter, company)
			await KintoneService.updateRecord('recruiters', recruiter.kintone_id, payload)
			return true
		} catch (error) {
			console.error(`[RECRUITER][pushUpdateToKintone] failed for kintone_id ${recruiter.kintone_id}:`, error.message)
			return false
		}
	}

	/**
	 * WEB (admin) delete — Kintone-first (ONLY in production).
	 * Removes the Kintone record (best-effort: proceeds even if it is already
	 * gone), then deletes the DB row. The echo DELETE_RECORD webhook is a
	 * harmless no-op (row already deleted).
	 * In development, skips Kintone deletion to avoid affecting real Kintone data.
	 */
	static async deleteRecruiterViaWeb(id) {
		const recruiter = await Recruiter.findByPk(id)
		if (!recruiter) {
			const error = new Error('Recruiter not found')
			error.status = 404
			throw error
		}

		if (recruiter.kintone_id && process.env.NODE_ENV === 'production') {
			try {
				const KintoneService = require('./kintoneService')
				await KintoneService.deleteRecord('recruiters', recruiter.kintone_id)
			} catch (error) {
				// Already deleted in Kintone, or Kintone unreachable — log and
				// still remove locally so the admin's intent is honored.
				console.error(`[RECRUITER][deleteViaWeb] Kintone delete failed for kintone_id ${recruiter.kintone_id}:`, error.message)
			}
		} else if (recruiter.kintone_id) {
			console.log(`[RECRUITER][deleteViaWeb] Skipping Kintone delete — NODE_ENV is not "production".`)
		}

		await sequelize.transaction(async transaction => {
			if (recruiter.companyId) {
				const company = await Company.findByPk(recruiter.companyId, { transaction })
				if (company && company.parent_recruiter_id === recruiter.id) {
					const nextRecruiter = await Recruiter.findOne({
						where: {
							companyId: recruiter.companyId,
							id: { [Op.ne]: recruiter.id },
						},
						order: [['createdAt', 'ASC']],
						transaction,
					})
					await company.update({ parent_recruiter_id: nextRecruiter ? nextRecruiter.id : null }, { transaction })
				}
			}
			await recruiter.destroy({ transaction })
		})
		return true
	}

	static async deleteRecruiter(recruiterId) {
		try {
			await Recruiter.destroy({ where: { kintone_id: recruiterId } })
		} catch (error) {
			console.error('Error deleting recruiter:', error)
			throw error
		}
	}

	/**
	 * Webhook (UPDATE_RECORD): updates personal fields by kintone_id. The
	 * Portfolio company assignment is authoritative; mismatched Kintone values
	 * are corrected without changing companyId.
	 */
	static async updateRecruiterByKintoneId(kintoneId, data) {
		const { company_name, ...personal } = data

		const recruiter = await Recruiter.findOne({ where: { kintone_id: kintoneId } })
		if (!recruiter) return null

		let companyAssignmentChanged = false
		await sequelize.transaction(async transaction => {
			if (company_name !== undefined) {
				const company = recruiter.companyId ? await Company.findByPk(recruiter.companyId, { transaction }) : null
				companyAssignmentChanged = normalizeCompanyName(company_name) !== normalizeCompanyName(company?.company_name)
			}

			await recruiter.update(personal, { transaction })
		})

		if (companyAssignmentChanged) {
			const fresh = await RecruiterService.getRecruiterById(recruiter.id, false, true)
			const synced = await RecruiterService.pushUpdateToKintone(fresh)
			if (synced === false) {
				throw createKintoneSyncError()
			}
		}

		return recruiter
	}

	static async deleteRecruiterByKintoneId(kintoneId) {
		const recruiter = await Recruiter.findOne({ where: { kintone_id: kintoneId } })
		if (!recruiter) return 0

		return await sequelize.transaction(async transaction => {
			if (recruiter.companyId) {
				const company = await Company.findByPk(recruiter.companyId, { transaction })
				if (company && company.parent_recruiter_id === recruiter.id) {
					const nextRecruiter = await Recruiter.findOne({
						where: {
							companyId: recruiter.companyId,
							id: { [Op.ne]: recruiter.id },
						},
						order: [['createdAt', 'ASC']],
						transaction,
					})
					await company.update({ parent_recruiter_id: nextRecruiter ? nextRecruiter.id : null }, { transaction })
				}
			}
			return await recruiter.destroy({ transaction })
		})
	}

	/**
	 * Kintone'dan kelgan rekruterlar ro'yxatini sinxronizatsiya qiladi.
	 * @param {Array} recruiterRecords - Kintone'dan olingan rekruterlar ro'yxati.
	 * @returns {Array} Yangi rekruterlar uchun email vazifalari massivi.
	 */
	static async syncRecruiterData(recruiterRecords) {
		console.log(`Rekruter sinxronizatsiyasi boshlandi: ${recruiterRecords.length} ta yozuv topildi.`)
		const emailTasks = []
		for (const record of recruiterRecords) {
			const kintoneId = record['$id']?.value
			if (!kintoneId) continue

			const existingRecruiter = await Recruiter.findOne({
				where: { kintone_id: kintoneId },
			})
			console.log(`Kintone ID: ${typeof kintoneId}, Mavjud rekruter: ${!!existingRecruiter}`)
			if (!existingRecruiter) {
				console.log(`Yangi rekruter topildi: Kintone ID ${kintoneId}. Bazaga qo'shilmoqda...`)
				const password = generatePassword.generate({
					length: 12,
					numbers: true,
					symbols: false,
					uppercase: true,
				})

				const recruiterData = {
					email: record.recruiterEmail?.value,
					password: password,
					first_name: record.recruiterFirstName?.value,
					last_name: record.recruiterLastName?.value,
					company_name: record.recruiterCompany?.value,
					phone: record.recruiterPhone?.value || null,
					kintone_id: kintoneId,
					active: true,
					// isPartner is intentionally NOT synced from Kintone — it is
					// admin-controlled at the company level (via CompanyService).
				}

				const newRecruiter = await this.createRecruiter(recruiterData)

				if (newRecruiter) {
					// >>> O'ZGARISH: Email vazifasini ro'yxatga qo'shamiz <<<
					emailTasks.push(formatRecruiterWelcomeEmail(newRecruiter.email, password, newRecruiter.first_name, newRecruiter.last_name))
				}
			}
		}
		console.log('Rekruter sinxronizatsiyasi yakunlandi.')
		return emailTasks
	}
}

module.exports = RecruiterService
