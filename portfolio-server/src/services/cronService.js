// services/CronService.js

const cron = require('node-cron')
const { Draft, Staff, sequelize } = require('../models')
const { sendBulkEmails } = require('../utils/emailService')
const { Op } = require('sequelize')
const MailServiceService = require('./mailServiceService')

const TASHKENT_TIME_ZONE = 'Asia/Tashkent'

const getDateParts = (date, timeZone) =>
	Object.fromEntries(
		new Intl.DateTimeFormat('en-US', {
			timeZone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
		})
			.formatToParts(date)
			.filter(part => part.type !== 'literal')
			.map(({ type, value }) => [type, Number(value)])
	)

const localMidnightToUtc = (year, month, day, timeZone) => {
	const wallClock = Date.UTC(year, month - 1, day)
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-US', {
			timeZone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hourCycle: 'h23',
		})
			.formatToParts(new Date(wallClock))
			.filter(part => part.type !== 'literal')
			.map(({ type, value }) => [type, Number(value)])
	)
	const localAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
	return new Date(wallClock - (localAsUtc - wallClock))
}

class CronService {
	static getPreviousTashkentDayRange(now = new Date()) {
		const currentDay = getDateParts(now, TASHKENT_TIME_ZONE)
		const previousDay = new Date(Date.UTC(currentDay.year, currentDay.month - 1, currentDay.day - 1))
		const year = previousDay.getUTCFullYear()
		const month = previousDay.getUTCMonth() + 1
		const day = previousDay.getUTCDate()
		const nextDay = new Date(Date.UTC(year, month - 1, day + 1))

		return {
			summaryDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
			startOfDay: localMidnightToUtc(year, month, day, TASHKENT_TIME_ZONE),
			endExclusive: localMidnightToUtc(nextDay.getUTCFullYear(), nextDay.getUTCMonth() + 1, nextDay.getUTCDate(), TASHKENT_TIME_ZONE),
		}
	}

	/**
	 * Kecha topshirilgan draft'lar haqida yaponiyalik staff'larga email jo'natadi.
	 */
	static async sendTodaysDraftsSummary(now = new Date()) {
		console.log('🚀 Running daily draft summary job for Japanese staff...')

		try {
			const { summaryDate, startOfDay, endExclusive } = CronService.getPreviousTashkentDayRange(now)

			// 1. Kecha (Toshkent vaqti) topshirilgan draft'larni olish
			const drafts = await sequelize.query(
				`
                SELECT DISTINCT ON (student_id) * FROM "Drafts"
                WHERE "submitted_at" >= :startOfDay AND "submitted_at" < :endExclusive
                ORDER BY student_id, "submitted_at" DESC;
                `,
				{
					replacements: { startOfDay, endExclusive },
					type: sequelize.QueryTypes.SELECT,
				}
			)

			if (drafts.length === 0) {
				console.log(`✅ No draft submissions found for ${summaryDate}. Job finished.`)
				return
			}

			// 3. Barcha aktiv staff xodimlarining emaillarini olish
			const staffMembers = await Staff.findAll({
				attributes: ['email'],
				where: { active: true },
			})

			if (staffMembers.length === 0) {
				console.log('⚠️ No active staff found to send emails to.')
				return
			}

			const staffEmails = staffMembers.map(staff => staff.email)
			const summaryDateFormatted = new Date(`${summaryDate}T00:00:00Z`).toLocaleDateString('ja-JP', {
				timeZone: TASHKENT_TIME_ZONE,
				year: 'numeric',
				month: '2-digit',
				day: '2-digit',
			})

			// >>> O'ZGARISH: Emailning HTML qismi asl yaponcha holatiga qaytarildi <<<
			const emailHtmlBody = `
            <div style="font-family: Arial, sans-serif; padding: 20px; line-height: 1.5;">
                <h2 style="color: #333;">📑 以下の学生たちがプロフィール情報を送信しました</h2>
                <p style="color: #555;">昨日提出された情報 (${summaryDateFormatted}):</p>
                <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
                    <thead>
                        <tr style="background-color: #f2f2f2;">
                            <th style="border: 1px solid #ddd; padding: 10px; text-align: left;">👤 学籍番号</th>
                            <th style="border: 1px solid #ddd; padding: 10px; text-align: left;">📅 提出日</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${drafts
													.map(
														draft => `
                        <tr>
                            <td style="border: 1px solid #ddd; padding: 10px;">${draft.student_id || '不明'}</td>
                            {/* >>> YAXSHILANISH: Sana yapon auditoriyasi uchun qulay formatda chiqarilmoqda <<< */}
                            <td style="border: 1px solid #ddd; padding: 10px;">${new Date(draft.submitted_at).toLocaleString('ja-JP', { timeZone: TASHKENT_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })}</td>
                        </tr>
                        `
													)
													.join('')}
                    </tbody>
                </table>
                <p style="margin-top: 20px; color: #777;">📧 ここで情報を確認できます: <a href="https://portfolio.jdu.uz/admin">https://portfolio.jdu.uz/admin</a></p>
                <hr style="margin-top: 20px; border: none; border-top: 1px solid #ddd;">
                <p style="color: #888; font-size: 12px;">⚠ このメールはシステムによって自動的に送信されました。返信しないでください。</p>
            </div>
            `

			// >>> O'ZGARISH: Email sarlavhasi va matni yapon tiliga o'zgartirildi <<<
			const emailTasks = staffEmails.map(email => ({
				to: email,
				subject: `📩 昨日提出された学生の情報 (${summaryDateFormatted})`,
				text: `昨日提出された学生情報の一覧 (${summaryDateFormatted})`,
				html: emailHtmlBody,
			}))

			if (emailTasks.length > 0) {
				console.log(`Sending daily summary to ${emailTasks.length} staff members...`)
				const report = await sendBulkEmails(emailTasks)

				console.log('--- Daily Email Report ---')
				console.log(`Total: ${report.total}, Successful: ${report.successful}, Failed: ${report.failed}`)
				if (report.failed > 0) {
					console.error('Failed to send to:', report.failedEmails)
				}
				console.log('--- Report End ---')
			}
		} catch (error) {
			console.error('❌ Error in scheduled daily draft summary job:', error)
		}
	}

	/**
	 * Cron job'ni rejalashtirish
	 */
	static scheduleJobs() {
		// Har kuni ertalab soat 6:00 da (Toshkent vaqti bilan) ishga tushadi
		cron.schedule('0 6 * * *', CronService.sendTodaysDraftsSummary, {
			scheduled: true,
			timezone: 'Asia/Tashkent',
		})

		console.log('📌 Daily draft summary job scheduled for 06:00 AM (Tashkent Time).')

		// Periodic email to public students - runs every hour and checks if it matches the configured schedule
		cron.schedule('0 * * * *', CronService.runPeriodicEmailJob, {
			scheduled: true,
			timezone: 'Asia/Tashkent',
		})
		console.log('📌 Periodic email job scheduled to check every hour (Tashkent Time).')
	}

	/**
	 * Periodic email job - sends emails to public students at configured intervals.
	 * Checks schedule_day_of_month and schedule_hour to determine if it's time to send.
	 */
	static async runPeriodicEmailJob() {
		console.log('🚀 Running periodic email job check...')
		try {
			const { MailServiceSetting } = require('../models')
			const setting = await MailServiceSetting.findOne({ where: { key: 'periodic_email' } })

			if (!setting || !setting.is_active) {
				console.log('📧 Periodic email is disabled. Skipping.')
				return
			}

			// Check if current day-of-month matches the configured schedule
			const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tashkent' }))
			if (setting.schedule_day_of_month !== null && setting.schedule_day_of_month !== undefined) {
				if (now.getDate() !== setting.schedule_day_of_month) {
					return // Not the configured day — skip silently
				}
			}

			// Check if current hour matches the configured schedule
			if (setting.schedule_hour !== null && setting.schedule_hour !== undefined) {
				if (now.getHours() !== setting.schedule_hour) {
					return // Not the configured hour — skip silently
				}
			}

			// Send every configured interval based on actual last send time.
			if (setting.last_sent_at) {
				const daysSinceLastSend = Math.floor((Date.now() - new Date(setting.last_sent_at).getTime()) / (1000 * 60 * 60 * 24))
				if (daysSinceLastSend < setting.period_days) {
					console.log(`📧 Only ${daysSinceLastSend} days since last send. Period is ${setting.period_days} days. Skipping.`)
					return
				}
			}

			// Check if current hour matches the configured schedule
			if (setting.schedule_hour !== null && setting.schedule_hour !== undefined) {
				if (now.getHours() !== setting.schedule_hour) {
					return // Not the configured hour — skip silently
				}
			}

			const hasSubject = typeof setting.message_subject === 'string' && setting.message_subject.trim().length > 0
			const hasBody = typeof setting.message_body === 'string' && setting.message_body.trim().length > 0
			if (!hasSubject || !hasBody) {
				console.log('📧 Periodic email message is missing. Skipping.')
				return
			}

			const report = await MailServiceService.sendPeriodicEmails()

			void report
		} catch (error) {
			console.error('❌ Error in periodic email job:', error)
		}
	}
}

module.exports = CronService
