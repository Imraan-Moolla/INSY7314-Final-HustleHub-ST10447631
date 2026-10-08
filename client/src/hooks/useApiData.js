import { useEffect, useState } from 'react'
import { errorMessage } from '../utils/errors'

// Runs loader() when the page opens and returns { status, data, error }.
// loader must be defined OUTSIDE the component so it doesn't change every render.
export function useApiData(loader) {
  const [state, setState] = useState({ status: 'loading', data: null, error: '' })

  useEffect(() => {
    let ignore = false

    loader()
      .then((data) => {
        if (!ignore) setState({ status: 'ready', data, error: '' })
      })
      .catch((err) => {
        if (!ignore) setState({ status: 'error', data: null, error: errorMessage(err) })
      })

    return () => {
      ignore = true
    }
  }, [loader])

  return state
}