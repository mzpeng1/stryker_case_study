'use client'

import { useState, useRef } from 'react'
import axios from 'axios'

interface UploadResult {
  success: boolean
  invoice_id?: string
  file_name?: string
  file_type?: string
  text_preview?: string
  parsed_data?: any
  error?: string
}

interface InvoiceUploadProps {
  onUploadSuccess: (result: UploadResult) => void
  onError: (error: string) => void
  onUploadStart?: () => void
}

export default function InvoiceUpload({ onUploadSuccess, onError, onUploadStart }: InvoiceUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [useOCR, setUseOCR] = useState(true)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const allowedTypes = ['.pdf', '.png', '.jpg', '.jpeg', '.txt']
  const maxSize = 10 * 1024 * 1024 // 10MB

  const validateFile = (file: File): string | null => {
    const fileExt = '.' + file.name.split('.').pop()?.toLowerCase()
    if (!allowedTypes.includes(fileExt)) {
      return `File type not allowed. Allowed types: ${allowedTypes.join(', ')}`
    }
    if (file.size > maxSize) {
      return `File too large. Maximum size: ${maxSize / (1024 * 1024)}MB`
    }
    
    // Warn about image files without OCR
    if (['.png', '.jpg', '.jpeg'].includes(fileExt) && !useOCR) {
      return `Warning: Image files (${fileExt}) require OCR to extract text. Please enable OCR for this file type.`
    }
    
    return null
  }

  const handleFileSelect = (file: File) => {
    const error = validateFile(file)
    if (error) {
      onError(error)
      return
    }
    setUploadedFile(file)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    
    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      handleFileSelect(files[0])
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      handleFileSelect(files[0])
    }
  }

  const handleUpload = async () => {
    if (!uploadedFile || isUploading) return

    setIsUploading(true)
    onUploadStart?.() // Notify parent component that upload started
    try {
      const formData = new FormData()
      formData.append('file', uploadedFile)
      formData.append('use_ocr', useOCR.toString())

      console.log('Uploading and parsing file:', uploadedFile.name)
      console.log('File type:', uploadedFile.type)
      console.log('File size:', uploadedFile.size)
      console.log('Use OCR:', useOCR)
      
      const response = await axios.post('/api/invoice/upload-and-parse', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 60000 // 60 second timeout for upload + parse
      })

      console.log('Upload and parse response:', response.data)
      console.log('Response status:', response.status)
      console.log('Response success:', response.data.success)
      console.log('Response parsed_data exists:', !!response.data.parsed_data)
      
      if (response.data.success) {
        console.log('Calling onUploadSuccess with:', response.data)
        onUploadSuccess(response.data)
        setUploadedFile(null)
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      } else {
        console.error('Upload failed - response.data.error:', response.data.error)
        onError(response.data.error || 'Upload and parse failed')
      }
    } catch (error: any) {
      console.error('Upload and parse error:', error)
      console.error('Error response:', error.response)
      console.error('Error message:', error.message)
      
      let errorMessage = 'Upload and parse failed'
      
      if (error.response?.data?.error) {
        errorMessage = error.response.data.error
      } else if (error.message) {
        errorMessage = error.message
      } else if (error.response?.status) {
        errorMessage = `Server error (${error.response.status})`
      }
      
      onError(errorMessage)
    } finally {
      setIsUploading(false)
    }
  }

  const handleClear = () => {
    setUploadedFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="bg-white  shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">Upload Invoice</h2>
        
        {/* File Type Toggle */}
        <div className="mb-6">
          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={useOCR}
              onChange={(e) => setUseOCR(e.target.checked)}
              className="h-4 w-4 text-light-teal focus:ring-light-teal border-gray-300"
            />
            <span className="text-sm text-gray-700">
              Enable OCR for image files (PNG, JPG)
            </span>
          </label>
        </div>

        {/* Drop Zone */}
        <div
          className={`border-2 border-dashed  p-8 text-center transition-colors ${
            isDragging
              ? 'border-light-teal bg-light-teal'
              : 'border-gray-300 hover:border-gray-400'
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {uploadedFile ? (
            <div className="space-y-4">
              <div className="flex items-center justify-center space-x-2">
                <svg className="h-8 w-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-lg font-medium text-gray-800">{uploadedFile.name}</span>
              </div>
              <p className="text-sm text-gray-600">
                Size: {(uploadedFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>
              <div className="flex space-x-3 justify-center">
                <button
                  onClick={handleUpload}
                  disabled={isUploading}
                  className="px-6 py-2 bg-blue-500 text-white hover:bg-selective-yellow disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading ? 'Processing...' : 'Upload & Parse'}
                </button>
                <button
                  onClick={handleClear}
                  className="px-6 py-2 bg-gray-300 text-gray-700 hover:bg-selective-yellow"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <div>
                <p className="text-lg font-medium text-gray-800">
                  Drop your invoice file here
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  or click to browse files
                </p>
              </div>
              <div className="text-xs text-gray-500">
                Supported formats: PDF, PNG, JPG, TXT (max 10MB)
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={allowedTypes.join(',')}
                onChange={handleFileInputChange}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 bg-gray-100 text-gray-700  hover:bg-gray-200"
              >
                Choose File
              </button>
            </div>
          )}
        </div>

        {/* Loading State */}
        {isUploading && (
          <div className="mt-4 flex items-center justify-center space-x-2">
            <div className="animate-spin h-4 w-4 border-b-2 border-light-teal"></div>
            <span className="text-sm text-gray-600">Processing file...</span>
          </div>
        )}
      </div>
    </div>
  )
}
