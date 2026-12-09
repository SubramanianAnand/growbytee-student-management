import { Link } from 'react-router-dom'
import { EmptyState } from '../components/common/ui'

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <EmptyState
        title="Page not found"
        hint="The page you are looking for does not exist or has moved."
        action={<Link to="/" className="text-sm text-brand hover:underline">Go to the dashboard</Link>}
      />
    </div>
  )
}