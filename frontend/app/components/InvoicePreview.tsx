'use client'

import { useState, useEffect } from 'react'
import axios from 'axios'
import { DatePicker } from '@/components/ui/date-picker'

interface SalesOrderHeader {
  SalesOrderNumber: string
  OrderDate: string
  TotalDue: number
  SubTotal: number
  TaxAmt: number
  Freight: number
  AccountNumber: string
  TerritoryName: string
}

interface SalesOrderDetail {
  ProductName: string
  OrderQty: number
  UnitPrice: number
  LineTotal: number
}

interface ParsedData {
  sales_order_header: SalesOrderHeader
  sales_order_details: SalesOrderDetail[]
}

interface InvoiceData {
  text: string
  file_name: string
  file_type: string
  use_ocr: boolean
  uploaded_at: string
  parsed_data?: ParsedData
  parsed_at?: string
}

interface InvoicePreviewProps {
  invoiceId: string
  onSaveSuccess: (salesOrderId: number) => void
  onError: (error: string) => void
}

export default function InvoicePreview({ invoiceId, onSaveSuccess, onError }: InvoicePreviewProps) {
  const [invoiceData, setInvoiceData] = useState<InvoiceData | null>(null)
  const [parsedData, setParsedData] = useState<ParsedData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  useEffect(() => {
    fetchInvoiceData()
  }, [invoiceId])

  // Auto-retry if invoice is not parsed yet
  useEffect(() => {
    if (invoiceData && !parsedData && !isLoading) {
      const timer = setTimeout(() => {
        fetchInvoiceData()
      }, 2000) // Retry after 2 seconds
      return () => clearTimeout(timer)
    }
  }, [invoiceData, parsedData, isLoading])

  const fetchInvoiceData = async () => {
    try {
      const response = await axios.get(`/api/invoice/preview/${invoiceId}`)
      if (response.data.success) {
        setInvoiceData(response.data.invoice_data)
        if (response.data.invoice_data.parsed_data) {
          setParsedData(response.data.invoice_data.parsed_data)
        }
      } else {
        onError(response.data.error || 'Failed to load invoice data')
      }
    } catch (error: any) {
      onError(error.response?.data?.error || 'Failed to load invoice data')
    } finally {
      setIsLoading(false)
    }
  }

  const handleParse = async () => {
    try {
      const response = await axios.post('/api/invoice/parse', { invoice_id: invoiceId })
      if (response.data.success) {
        setParsedData(response.data.parsed_data)
        setInvoiceData(prev => prev ? { ...prev, parsed_data: response.data.parsed_data } : null)
      } else {
        onError(response.data.error || 'Failed to parse invoice')
      }
    } catch (error: any) {
      onError(error.response?.data?.error || 'Failed to parse invoice')
    }
  }

  const handleSave = async () => {
    if (!parsedData) return

    setIsSaving(true)
    try {
      const response = await axios.post('/api/invoice/save', {
        invoice_id: invoiceId,
        invoice_data: parsedData
      })
      if (response.data.success) {
        onSaveSuccess(response.data.sales_order_id)
      } else {
        onError(response.data.error || 'Failed to save invoice')
      }
    } catch (error: any) {
      onError(error.response?.data?.error || 'Failed to save invoice')
    } finally {
      setIsSaving(false)
    }
  }

  const updateHeaderField = (field: keyof SalesOrderHeader, value: string | number) => {
    if (!parsedData) return
    setParsedData({
      ...parsedData,
      sales_order_header: {
        ...parsedData.sales_order_header,
        [field]: value
      }
    })
  }

  const calculateSubtotal = (details: SalesOrderDetail[]) => {
    return details.reduce((sum, item) => sum + item.LineTotal, 0)
  }

  const calculateTotals = (details: SalesOrderDetail[], header: SalesOrderHeader) => {
    const subtotal = calculateSubtotal(details)
    const taxRate = header.TaxAmt > 0 ? header.TaxAmt / (header.SubTotal || 1) : 0
    const freightRate = header.Freight > 0 ? header.Freight / (header.SubTotal || 1) : 0
    
    const newTaxAmt = subtotal * taxRate
    const newFreight = subtotal * freightRate
    const newTotalDue = subtotal + newTaxAmt + newFreight
    
    return {
      SubTotal: subtotal,
      TaxAmt: newTaxAmt,
      Freight: newFreight,
      TotalDue: newTotalDue
    }
  }

  const updateDetailField = (index: number, field: keyof SalesOrderDetail, value: string | number) => {
    if (!parsedData) return
    const newDetails = [...parsedData.sales_order_details]
    newDetails[index] = {
      ...newDetails[index],
      [field]: value
    }
    
    // Recalculate LineTotal if UnitPrice or OrderQty changed
    if (field === 'UnitPrice' || field === 'OrderQty') {
      newDetails[index].LineTotal = Number(newDetails[index].UnitPrice) * Number(newDetails[index].OrderQty)
    }
    
    // Recalculate totals based on updated line items
    const newTotals = calculateTotals(newDetails, parsedData.sales_order_header)
    
    setParsedData({
      ...parsedData,
      sales_order_details: newDetails,
      sales_order_header: {
        ...parsedData.sales_order_header,
        ...newTotals
      }
    })
  }

  const addLineItem = () => {
    if (!parsedData) return
    const newDetails = [
      ...parsedData.sales_order_details,
      { ProductName: '', OrderQty: 1, UnitPrice: 0, LineTotal: 0 }
    ]
    
    // Recalculate totals based on updated line items
    const newTotals = calculateTotals(newDetails, parsedData.sales_order_header)
    
    setParsedData({
      ...parsedData,
      sales_order_details: newDetails,
      sales_order_header: {
        ...parsedData.sales_order_header,
        ...newTotals
      }
    })
  }

  const removeLineItem = (index: number) => {
    if (!parsedData || parsedData.sales_order_details.length <= 1) return
    const newDetails = parsedData.sales_order_details.filter((_, i) => i !== index)
    
    // Recalculate totals based on updated line items
    const newTotals = calculateTotals(newDetails, parsedData.sales_order_header)
    
    setParsedData({
      ...parsedData,
      sales_order_details: newDetails,
      sales_order_header: {
        ...parsedData.sales_order_header,
        ...newTotals
      }
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-b-2 border-light-teal"></div>
      </div>
    )
  }

  if (!invoiceData) {
    return (
      <div className="text-center text-red-600">
        Failed to load invoice data
      </div>
    )
  }

  return (
    <div className="w-full max-w-7xl mx-auto">
      <div className="bg-white  shadow-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Invoice Preview</h2>
          <div className="flex space-x-3">
            {parsedData && (
              <>
                <button
                  onClick={() => setIsEditing(!isEditing)}
                  className="px-4 py-2 bg-gray-500 text-white  hover:bg-gray-600"
                >
                  {isEditing ? 'View' : 'Edit'}
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="px-4 py-2 bg-green-500 text-white  hover:bg-green-600 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save to Database'}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* File Preview */}
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Original File</h3>
            <div className="border  p-4 bg-gray-50">
              <div className="mb-2">
                <span className="font-medium">File:</span> {invoiceData.file_name}
              </div>
              <div className="mb-2">
                <span className="font-medium">Type:</span> {invoiceData.file_type}
              </div>
              <div className="mb-4">
                <span className="font-medium">OCR:</span> {invoiceData.use_ocr ? 'Enabled' : 'Disabled'}
              </div>
              <div className="max-h-96 overflow-y-auto">
                <pre className="text-sm text-gray-700 whitespace-pre-wrap">
                  {invoiceData.text}
                </pre>
              </div>
            </div>
          </div>

          {/* Parsed Data */}
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Parsed Data</h3>
            {!parsedData ? (
              <div className="text-center text-gray-500 py-8">
                {isLoading ? (
                  <div className="space-y-4">
                    <div className="animate-spin h-8 w-8 border-b-2 border-light-teal mx-auto"></div>
                    <p>Parsing invoice with AI...</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p>Click "Parse with AI" to extract structured data</p>
                    <button
                      onClick={handleParse}
                      className="px-4 py-2 bg-blue-500 text-white hover:bg-selective-yellow"
                    >
                      Parse with AI
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {/* Header Information */}
                <div className="border  p-4">
                  <h4 className="font-semibold text-gray-800 mb-3">Order Header</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Order Number</label>
                      <input
                        type="text"
                        value={parsedData.sales_order_header.SalesOrderNumber}
                        onChange={(e) => updateHeaderField('SalesOrderNumber', e.target.value)}
                        disabled={!isEditing}
                        className="mt-1 block w-full border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100 focus:ring-1 focus:ring-light-teal focus:border-light-teal"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Order Date</label>
                      <DatePicker
                        value={parsedData.sales_order_header.OrderDate}
                        onChange={(value) => updateHeaderField('OrderDate', value)}
                        placeholder="Select order date"
                        disabled={!isEditing}
                        className=""
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Account Number</label>
                      <input
                        type="text"
                        value={parsedData.sales_order_header.AccountNumber}
                        onChange={(e) => updateHeaderField('AccountNumber', e.target.value)}
                        disabled={!isEditing}
                        className="mt-1 block w-full border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100 focus:ring-1 focus:ring-light-teal focus:border-light-teal"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Territory</label>
                      <input
                        type="text"
                        value={parsedData.sales_order_header.TerritoryName}
                        onChange={(e) => updateHeaderField('TerritoryName', e.target.value)}
                        disabled={!isEditing}
                        className="mt-1 block w-full border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100 focus:ring-1 focus:ring-light-teal focus:border-light-teal"
                      />
                    </div>
                  </div>
                </div>

                {/* Line Items */}
                <div className="border  p-4">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-semibold text-gray-800">Line Items</h4>
                    {isEditing && (
                      <button
                        onClick={addLineItem}
                        className="px-3 py-1 bg-blue-500 text-white text-sm hover:bg-selective-yellow"
                      >
                        Add Item
                      </button>
                    )}
                  </div>
                  <div className="space-y-3">
                    {parsedData.sales_order_details.map((item, index) => (
                      <div key={index} className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-5">
                          <label className="block text-xs font-medium text-gray-700">Product</label>
                          <input
                            type="text"
                            value={item.ProductName}
                            onChange={(e) => updateDetailField(index, 'ProductName', e.target.value)}
                            disabled={!isEditing}
                            className="mt-1 block w-full border border-gray-300 px-2 py-1 text-sm disabled:bg-gray-100 focus:ring-1 focus:ring-light-teal focus:border-light-teal"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs font-medium text-gray-700">Qty</label>
                          <input
                            type="number"
                            value={item.OrderQty}
                            onChange={(e) => updateDetailField(index, 'OrderQty', Number(e.target.value))}
                            disabled={!isEditing}
                            className="mt-1 block w-full border border-gray-300 px-2 py-1 text-sm disabled:bg-gray-100 focus:ring-1 focus:ring-light-teal focus:border-light-teal"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs font-medium text-gray-700">Unit Price</label>
                          <input
                            type="number"
                            step="0.01"
                            value={item.UnitPrice}
                            onChange={(e) => updateDetailField(index, 'UnitPrice', Number(e.target.value))}
                            disabled={!isEditing}
                            className="mt-1 block w-full border border-gray-300 px-2 py-1 text-sm disabled:bg-gray-100 focus:ring-1 focus:ring-light-teal focus:border-light-teal"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs font-medium text-gray-700">Total</label>
                          <input
                            type="number"
                            step="0.01"
                            value={item.LineTotal}
                            disabled
                            className="mt-1 block w-full border border-gray-300 px-2 py-1 text-sm bg-gray-100 focus:ring-1 focus:ring-light-teal focus:border-light-teal"
                          />
                        </div>
                        {isEditing && parsedData.sales_order_details.length > 1 && (
                          <div className="col-span-1">
                            <button
                              onClick={() => removeLineItem(index)}
                              className="text-red-500 hover:text-red-700"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Totals */}
                <div className="border  p-4">
                  <h4 className="font-semibold text-gray-800 mb-3">Totals</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span>${parsedData.sales_order_header.SubTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax:</span>
                      <span>${parsedData.sales_order_header.TaxAmt.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Freight:</span>
                      <span>${parsedData.sales_order_header.Freight.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-lg border-t pt-2">
                      <span>Total Due:</span>
                      <span>${parsedData.sales_order_header.TotalDue.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
