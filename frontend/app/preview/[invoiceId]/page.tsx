'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import InvoicePreview from '../../components/InvoicePreview'

interface PageProps {
  params: {
    invoiceId: string
  }
}

export default function PreviewPage({ params }: PageProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const router = useRouter()

  const handleSaveSuccess = (salesOrderId: number) => {
    alert(`Invoice saved successfully! Sales Order ID: ${salesOrderId}`)
    router.push('/invoices')
  }

  const handleError = (errorMessage: string) => {
    setError(errorMessage)
  }

  useEffect(() => {
    // Check if invoice exists
    const checkInvoice = async () => {
      try {
        const response = await fetch(`/api/invoice/preview/${params.invoiceId}`)
        if (!response.ok) {
          const errorData = await response.json()
          setError(errorData.error || 'Invoice not found')
        }
      } catch (err) {
        setError('Failed to load invoice')
      } finally {
        setIsLoading(false)
      }
    }

    checkInvoice()
  }, [params.invoiceId])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
        <div className="max-w-7xl mx-auto px-4">
          <div className="bg-white  shadow-xl p-8 text-center">
            <div className="animate-spin h-12 w-12 border-b-2 border-light-teal mx-auto mb-4"></div>
            <p className="text-gray-600">Loading invoice...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
        <div className="max-w-4xl mx-auto px-4">
          <div className="bg-white  shadow-xl p-8 text-center">
            <h1 className="text-2xl font-bold text-gray-800 mb-4">Error</h1>
            <p className="text-gray-600 mb-6">{error}</p>
            <div className="space-x-4">
              <button
                onClick={() => router.push('/upload')}
                className="px-6 py-2 bg-blue-500 text-white hover:bg-selective-yellow transition-colors"
              >
                Upload New Invoice
              </button>
              <button
                onClick={() => router.push('/invoices')}
                className="px-6 py-2 bg-gray-500 text-white  hover:bg-gray-600 transition-colors"
              >
                View All Invoices
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="max-w-7xl mx-auto px-4">
        <div className="mb-6">
          <button
            onClick={() => router.push('/upload')}
            className="px-4 py-2 bg-gray-500 text-white  hover:bg-gray-600 transition-colors"
          >
            ← Back to Upload
          </button>
        </div>
        
        <InvoicePreview
          invoiceId={params.invoiceId}
          onSaveSuccess={handleSaveSuccess}
          onError={handleError}
        />
      </div>
    </div>
  )
}

