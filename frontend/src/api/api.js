import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000',
})

function getErrorMessage(error, fallbackMessage) {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  return error.message || fallbackMessage
}

export async function getHealth() {
  try {
    const response = await api.get('/health')
    return response.data
  } catch (error) {
    throw new Error(`Backend offline: ${getErrorMessage(error, 'Request failed')}`, { cause: error })
  }
}

export async function getTestSummary() {
  try {
    const response = await api.get('/simulate/test-summary')
    return response.data
  } catch (error) {
    throw new Error(`Unable to fetch test summary: ${getErrorMessage(error, 'Request failed')}`, { cause: error })
  }
}

export async function runSimulation({ eav = false, noise = false, faultClass = null } = {}) {
  try {
    const response = await api.post('/simulate', {
      eav,
      noise,
      fault_class: faultClass && faultClass !== 'random' ? faultClass : null,
    })
    return response.data
  } catch (error) {
    throw new Error(`Simulation failed: ${getErrorMessage(error, 'Request failed')}`, { cause: error })
  }
}
