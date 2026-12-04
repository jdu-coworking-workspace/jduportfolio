jest.mock('../src/controllers/adminController', () => ({
	create: jest.fn(),
	getById: jest.fn(),
	update: jest.fn(),
	delete: jest.fn(),
	getStudentPassword: jest.fn(),
	resetStudentPassword: jest.fn(),
}))

const router = require('../src/routes/admins-route')
const authMiddleware = require('../src/middlewares/auth-middleware')
const { adminOnly } = require('../src/middlewares/admin-middleware')

describe('Admin route authorization', () => {
	test('all admin endpoints are behind authentication and admin-role guards', () => {
		const authIndex = router.stack.findIndex(layer => layer.handle === authMiddleware)
		const adminIndex = router.stack.findIndex(layer => layer.handle === adminOnly)
		const routeIndices = router.stack.map((layer, index) => (layer.route ? index : -1)).filter(index => index !== -1)

		expect(authIndex).toBeGreaterThanOrEqual(0)
		expect(adminIndex).toBeGreaterThan(authIndex)
		expect(routeIndices.length).toBeGreaterThan(0)
		expect(routeIndices.every(index => adminIndex < index)).toBe(true)
	})
})
