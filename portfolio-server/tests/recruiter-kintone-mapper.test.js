const { toKintoneRecord } = require('../src/utils/recruiterKintoneMapper')

describe('Recruiter Kintone mapping', () => {
	test('clears the company field using Kintone’s unassigned placeholder', () => {
		const record = toKintoneRecord({ email: 'recruiter@example.com' }, null)

		expect(record.recruiterCompany).toEqual({ value: '-' })
	})
})
