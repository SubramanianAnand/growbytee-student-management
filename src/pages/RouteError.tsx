import { Link } from 'react-router-dom'
import { EmptyState } from '../components/common/ui'

export default function RouteError() {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <EmptyState
        title="Something went wrong"
        hint="This page hit an unexpected error. Reloading usually fixes it. If you reset the demo data from the account menu, everything starts fresh."
        action={
          <div className="flex gap-4 text-sm">
            <button onClick={() => window.location.reload()} className="text-brand hover:underline">Reload the page</button>
            <Link to="/" className="text-brand hover:underline">Go to the dashboard</Link>
          </div>
        }
      />
    </div>
  )
}