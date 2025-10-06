'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import InvoiceUpload from '../components/InvoiceUpload'

export default function UploadPage() {
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const handleUploadSuccess = async (result: any) => {
    setError('')
    
    try {
      console.log('Upload and parse completed for invoice:', result.invoice_id)
      console.log('Full result object:', result)
      console.log('Parse result:', result.parsed_data)
      console.log('Success flag:', result.success)
      
      if (result.success && result.parsed_data) {
        console.log('Invoice uploaded and parsed successfully')
        // Navigate to preview page with the invoice ID
        router.push(`/preview/${result.invoice_id}`)
      } else {
        console.error('Upload failed - success:', result.success, 'parsed_data:', !!result.parsed_data)
        console.error('Error in result:', result.error)
        throw new Error(result.error || 'Failed to parse invoice')
      }
    } catch (err: any) {
      console.error('Upload/parse error:', err)
      console.error('Error stack:', err.stack)
      setError(err.message || 'Failed to process invoice')
    }
  }

  const handleError = (errorMessage: string) => {
    setError(errorMessage)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white  shadow-xl p-8">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-800 mb-4">
              Upload Invoice
            </h1>
            <p className="text-gray-600">
              Upload your invoice file and let AI extract the data automatically
            </p>
          </div>

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3  mb-6">
              {error}
            </div>
          )}

          {isUploading ? (
            <div className="text-center py-12">
              <div className="animate-spin h-16 w-16 border-b-2 border-light-teal mx-auto mb-4"></div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Processing Invoice</h2>
              <p className="text-gray-600">Uploading file and analyzing with AI...</p>
              <p className="text-sm text-gray-500 mt-2">This may take a few moments</p>
            </div>
          ) : (
            <InvoiceUpload 
              onUploadSuccess={handleUploadSuccess}
              onError={handleError}
              onUploadStart={() => setIsUploading(true)}
            />
          )}

          <div className="mt-8 text-center">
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
