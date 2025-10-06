'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'

export default function Home() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="max-w-6xl mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-slate-900 mb-4">
            Invoice Processing System
          </h1>
          <p className="text-xl text-slate-600 max-w-3xl mx-auto">
            Upload and process invoices with AI-powered text extraction and parsing. 
            Manage your sales orders with ease.
          </p>
        </div>

        {/* Main Actions */}
        <div className="grid md:grid-cols-2 gap-8 mb-12">
          <div className="bg-white  shadow-xl p-8 text-center">
            <h2 className="text-2xl font-bold text-slate-900 mb-4">Upload Invoice</h2>
            <p className="text-slate-600 mb-6">
              Upload PDF, PNG, or TXT invoice files and let AI extract and parse the data automatically.
            </p>
            <Button 
              size="lg" 
              onClick={() => router.push('/upload')}
              className="w-full"
            >
              Upload New Invoice
            </Button>
          </div>

          <div className="bg-white  shadow-xl p-8 text-center">
            <h2 className="text-2xl font-bold text-slate-900 mb-4">View Invoices</h2>
            <p className="text-slate-600 mb-6">
              Browse and manage all your processed invoices and sales orders.
            </p>
            <Button 
              size="lg" 
              variant="outline"
              onClick={() => router.push('/invoices')}
              className="w-full"
            >
              View All Invoices
            </Button>
          </div>
        </div>

      </div>
    </div>
  )
}