import { useContext } from 'react'
import { Navigate } from 'react-router-dom'
import PropTypes from 'prop-types'
import { UserContext } from '../contexts/UserContext'

const ProtectedRoute = ({ children, allowedRoles }) => {
	const { role: userRole, activeUser, isInitializing } = useContext(UserContext)

	if (isInitializing) {
		return null
	}

	if (!userRole || !activeUser) {
		return <Navigate to='/login' />
	} else if (allowedRoles && !allowedRoles.includes(userRole)) {
		return <Navigate to='/unauthorized' />
	} else {
		return children
	}
}

ProtectedRoute.propTypes = {
	children: PropTypes.node.isRequired,
	allowedRoles: PropTypes.arrayOf(PropTypes.string),
}

export default ProtectedRoute
