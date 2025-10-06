'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'

interface InvoiceDetail {
  SalesOrderID: number
  SalesOrderNumber: string
  OrderDate: string
  TotalDue: number
  SubTotal: number
  TaxAmt: number
  Freight: number
  AccountNumber: string
  territory_name: string
  lineItems: LineItem[]
}

interface LineItem {
  SalesOrderDetailID: number
  ProductName: string
  OrderQty: number
  UnitPrice: number
  LineTotal: number
}

interface PageProps {
  params: {
    salesOrderId: string
  }
}

export default function InvoiceDetailPage({ params }: PageProps) {
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const router = useRouter()

  useEffect(() => {
    fetchInvoiceDetail()
  }, [params.salesOrderId])

  const fetchInvoiceDetail = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/invoice/detail/${params.salesOrderId}`)
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to fetch invoice')
      }
      
      const data = await response.json()
      setInvoice(data)
    } catch (err: any) {
      setError(err.message || 'Failed to fetch invoice')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!invoice) return

    setIsSaving(true)
    try {
      const response = await fetch(`/api/invoice/update/${params.salesOrderId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(invoice)
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to update invoice')
      }

      setIsEditing(false)
      alert('Invoice updated successfully!')
    } catch (err: any) {
      alert(err.message || 'Failed to update invoice')
    } finally {
      setIsSaving(false)
    }
  }

  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    if (!invoice) return

    const newLineItems = [...invoice.lineItems]
    newLineItems[index] = {
      ...newLineItems[index],
      [field]: value
    }

    // Recalculate LineTotal if UnitPrice or OrderQty changed
    if (field === 'UnitPrice' || field === 'OrderQty') {
      newLineItems[index].LineTotal = Number(newLineItems[index].UnitPrice) * Number(newLineItems[index].OrderQty)
    }

    setInvoice({
      ...invoice,
      lineItems: newLineItems
    })
  }

  const addLineItem = () => {
    if (!invoice) return

    const newLineItem: LineItem = {
      SalesOrderDetailID: 0,
      ProductName: '',
      OrderQty: 1,
      UnitPrice: 0,
      LineTotal: 0
    }

    setInvoice({
      ...invoice,
      lineItems: [...invoice.lineItems, newLineItem]
    })
  }

  const removeLineItem = (index: number) => {
    if (!invoice || invoice.lineItems.length <= 1) return

    const newLineItems = invoice.lineItems.filter((_, i) => i !== index)
    setInvoice({
      ...invoice,
      lineItems: newLineItems
    })
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
        <div className="max-w-7xl mx-auto px-4">
          <div className="bg-white  shadow-xl p-8 text-center">
            <div className="animate-spin h-12 w-12 border-b-2 border-light-teal mx-auto mb-4"></div>
            <p className="text-gray-600">Loading invoice details...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
        <div className="max-w-4xl mx-auto px-4">
          <div className="bg-white  shadow-xl p-8 text-center">
            <h1 className="text-2xl font-bold text-gray-800 mb-4">Error</h1>
            <p className="text-gray-600 mb-6">{error || 'Invoice not found'}</p>
            <Button onClick={() => router.push('/invoices')}>
              Back to Invoices
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="max-w-7xl mx-auto px-4">
        <div className="mb-6 flex justify-between items-center">
          <Button variant="outline" onClick={() => router.push('/invoices')}>
            ← Back to Invoices
          </Button>
          
          <div className="flex space-x-3">
            {!isEditing ? (
              <Button onClick={() => setIsEditing(true)}>
                Edit Invoice
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setIsEditing(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleSave}
                  disabled={isSaving}
                  variant="default"
                  className="bg-green-600 hover:bg-green-700"
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="bg-white  shadow-xl p-8">
          <div className="mb-8 bg-slate-50 border border-slate-200 p-6 ">
            <h1 className="text-4xl font-bold text-slate-900 mb-2">
              Invoice {invoice.SalesOrderNumber}
            </h1>
            <p className="text-lg font-semibold text-slate-700">
              Sales Order ID: {invoice.SalesOrderID}
            </p>
          </div>

          {/* Invoice Header */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-800">Order Date</label>
              <DatePicker
                value={invoice.OrderDate}
                onChange={(value) => setInvoice({...invoice, OrderDate: value})}
                placeholder="Select order date"
                disabled={!isEditing}
                className="h-11 text-base font-medium"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-800">Account Number</label>
              <Input
                type="text"
                value={invoice.AccountNumber}
                onChange={(e) => setInvoice({...invoice, AccountNumber: e.target.value})}
                disabled={!isEditing}
                className="h-11 text-base font-medium"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-800">Territory</label>
              <Input
                type="text"
                value={invoice.territory_name}
                onChange={(e) => setInvoice({...invoice, territory_name: e.target.value})}
                disabled={!isEditing}
                className="h-11 text-base font-medium"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-800">Total Due</label>
              <Input
                type="text"
                value={formatCurrency(invoice.TotalDue)}
                disabled
                className="h-11 text-base font-bold bg-slate-100 text-slate-900"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="mb-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-3xl font-bold text-slate-900">Line Items</h2>
              {isEditing && (
                <Button
                  onClick={addLineItem}
                  size="lg"
                  className="bg-green-600 hover:bg-green-700"
                >
                  + Add Item
                </Button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full bg-white border border-slate-200 ">
                <thead className="bg-slate-800">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-white uppercase tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-white uppercase tracking-wider">
                      Quantity
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-white uppercase tracking-wider">
                      Unit Price
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-white uppercase tracking-wider">
                      Line Total
                    </th>
                    {isEditing && (
                      <th className="px-6 py-4 text-left text-sm font-semibold text-white uppercase tracking-wider">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {invoice.lineItems.map((item, index) => (
                    <tr key={index} className="hover:bg-slate-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Input
                          type="text"
                          value={item.ProductName}
                          onChange={(e) => updateLineItem(index, 'ProductName', e.target.value)}
                          disabled={!isEditing}
                          className="h-10 text-base font-medium"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Input
                          type="number"
                          value={item.OrderQty}
                          onChange={(e) => updateLineItem(index, 'OrderQty', Number(e.target.value))}
                          disabled={!isEditing}
                          className="h-10 text-base font-medium"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Input
                          type="number"
                          step="0.01"
                          value={item.UnitPrice}
                          onChange={(e) => updateLineItem(index, 'UnitPrice', Number(e.target.value))}
                          disabled={!isEditing}
                          className="h-10 text-base font-medium"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Input
                          type="text"
                          value={formatCurrency(item.LineTotal)}
                          disabled
                          className="h-10 text-base font-bold bg-slate-100 text-slate-900"
                        />
                      </td>
                      {isEditing && (
                        <td className="px-6 py-4 whitespace-nowrap">
                          {invoice.lineItems.length > 1 && (
                            <Button
                              onClick={() => removeLineItem(index)}
                              variant="destructive"
                              size="sm"
                            >
                              Remove
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="bg-slate-100 border border-slate-300 p-8 ">
            <div className="max-w-md ml-auto">
              <div className="space-y-4">
                <div className="flex justify-between items-center py-2">
                  <span className="text-lg font-semibold text-slate-800">Subtotal:</span>
                  <span className="text-lg font-bold text-slate-900">{formatCurrency(invoice.SubTotal)}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-lg font-semibold text-slate-800">Tax:</span>
                  <span className="text-lg font-bold text-slate-900">{formatCurrency(invoice.TaxAmt)}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-lg font-semibold text-slate-800">Freight:</span>
                  <span className="text-lg font-bold text-slate-900">{formatCurrency(invoice.Freight)}</span>
                </div>
                <div className="flex justify-between items-center text-2xl font-bold border-t-2 border-slate-400 pt-4 mt-4">
                  <span className="text-slate-900">Total Due:</span>
                  <span className="text-light-teal font-semibold">{formatCurrency(invoice.TotalDue)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
