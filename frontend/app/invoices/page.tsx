'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'

interface Invoice {
  SalesOrderID: number
  SalesOrderNumber: string
  OrderDate: string
  TotalDue: number
  AccountNumber: string
  territory_name: string
}

interface PaginationInfo {
  current_page: number
  total_pages: number
  total_count: number
  limit: number
  offset: number
  has_next: boolean
  has_previous: boolean
}

interface FiltersInfo {
  sort_by: string
  sort_order: string
}

interface ApiResponse {
  data: Invoice[]
  pagination: PaginationInfo
  filters: FiltersInfo
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [pagination, setPagination] = useState<PaginationInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [sortBy, setSortBy] = useState('OrderDate')
  const [sortOrder, setSortOrder] = useState('DESC')
  const router = useRouter()

  useEffect(() => {
    fetchInvoices(currentPage)
  }, [currentPage, sortBy, sortOrder])

  const fetchInvoices = useCallback(async (page: number = 1) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        limit: '20',
        page: page.toString(),
        sort_by: sortBy,
        sort_order: sortOrder
      })
      
      const response = await fetch(`/api/sales/recent-orders?${params}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch invoices')
      }
      
      const data: ApiResponse = await response.json()
      setInvoices(data.data)
      setPagination(data.pagination)
    } catch (err: any) {
      setError(err.message || 'Failed to load invoices')
    } finally {
      setLoading(false)
    }
  }, [sortBy, sortOrder])

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  const handleSortChange = (field: string, order: string) => {
    setSortBy(field)
    setSortOrder(order)
    setCurrentPage(1) // Reset to first page when sorting
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const handleViewInvoice = (salesOrderId: number) => {
    router.push(`/invoice/${salesOrderId}`)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
        <div className="max-w-7xl mx-auto px-4">
          <div className="bg-white  shadow-xl p-8 text-center">
            <div className="animate-spin h-12 w-12 border-b-2 border-light-teal mx-auto mb-4"></div>
            <p className="text-gray-600">Loading invoices...</p>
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
            <Button onClick={() => router.push('/')}>
              Back to Home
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
          <div>
            <h1 className="text-4xl font-bold text-slate-900 mb-2">Invoices</h1>
            <p className="text-slate-600">View and manage all sales orders</p>
          </div>
          <div className="flex space-x-3">
            <Button variant="outline" onClick={() => router.push('/')}>
              ← Back to Home
            </Button>
            <Button onClick={() => router.push('/upload')}>
              Upload New Invoice
            </Button>
          </div>
        </div>

        {/* Sort Controls */}
        <div className="bg-white  shadow-lg p-6 mb-6">
          <div className="flex flex-col lg:flex-row gap-4 items-end">
            <div className="flex-1">
              <h3 className="text-lg font-medium text-slate-700 mb-4">Sort & Filter Options</h3>
            </div>
            
            {/* Sort Controls */}
            <div className="flex flex-col lg:flex-row gap-4">
              <div>
                <label htmlFor="sortBy" className="block text-sm font-medium text-slate-700 mb-2">
                  Sort By
                </label>
                <select
                  id="sortBy"
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value, sortOrder)}
                  className="px-3 py-2 border border-slate-300 shadow-sm focus:outline-none focus:ring-2 focus:ring-light-teal focus:border-light-teal"
                >
                  <option value="OrderDate">Order Date</option>
                  <option value="TotalDue">Total Amount</option>
                  <option value="SalesOrderNumber">Order Number</option>
                  <option value="AccountNumber">Customer</option>
                  <option value="territory_name">Territory</option>
                </select>
              </div>
              
              <div>
                <label htmlFor="sortOrder" className="block text-sm font-medium text-slate-700 mb-2">
                  Order
                </label>
                <select
                  id="sortOrder"
                  value={sortOrder}
                  onChange={(e) => handleSortChange(sortBy, e.target.value)}
                  className="px-3 py-2 border border-slate-300 shadow-sm focus:outline-none focus:ring-2 focus:ring-light-teal focus:border-light-teal"
                >
                  <option value="DESC">Descending</option>
                  <option value="ASC">Ascending</option>
                </select>
              </div>
              
              {/* Clear Filters */}
              {(sortBy !== 'OrderDate' || sortOrder !== 'DESC') && (
                <div className="flex items-end">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSortBy('OrderDate')
                      setSortOrder('DESC')
                      setCurrentPage(1)
                    }}
                    className="px-4 py-2"
                  >
                    Reset Sort
                  </Button>
                </div>
              )}
            </div>
          </div>
          
          {/* Active Filters Display */}
          {(sortBy !== 'OrderDate' || sortOrder !== 'DESC') && (
            <div className="mt-4 pt-4 border-t border-slate-200">
              <div className="flex flex-wrap gap-2">
                <span className="text-sm font-medium text-slate-600">Active sort:</span>
                <span className="inline-flex items-center px-2.5 py-0.5  text-xs font-medium bg-green-100 text-green-800">
                  {sortBy.replace(/([A-Z])/g, ' $1').toLowerCase()} ({sortOrder.toLowerCase()})
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white  shadow-xl overflow-hidden">
          {invoices.length === 0 ? (
            <div className="p-8 text-center">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">No Invoices Found</h2>
              <p className="text-gray-600 mb-6">Get started by uploading your first invoice</p>
              <Button onClick={() => router.push('/upload')}>
                Upload Invoice
              </Button>
            </div>
          ) : (
            <>
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
                <h2 className="text-lg font-semibold text-slate-800">
                  Recent Orders {pagination && `(${pagination.total_count} total)`}
                </h2>
              </div>
              
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-800">
                    <tr>
                      <th 
                        className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider cursor-pointer hover:bg-slate-700 transition-colors"
                        onClick={() => {
                          const newOrder = sortBy === 'SalesOrderNumber' && sortOrder === 'ASC' ? 'DESC' : 'ASC'
                          handleSortChange('SalesOrderNumber', newOrder)
                        }}
                      >
                        <div className="flex items-center gap-1">
                          Order Number
                          {sortBy === 'SalesOrderNumber' && (
                            <span className="text-xs">
                              {sortOrder === 'ASC' ? '↑' : '↓'}
                            </span>
                          )}
                        </div>
                      </th>
                      <th 
                        className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider cursor-pointer hover:bg-slate-700 transition-colors"
                        onClick={() => {
                          const newOrder = sortBy === 'OrderDate' && sortOrder === 'ASC' ? 'DESC' : 'ASC'
                          handleSortChange('OrderDate', newOrder)
                        }}
                      >
                        <div className="flex items-center gap-1">
                          Date
                          {sortBy === 'OrderDate' && (
                            <span className="text-xs">
                              {sortOrder === 'ASC' ? '↑' : '↓'}
                            </span>
                          )}
                        </div>
                      </th>
                      <th 
                        className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider cursor-pointer hover:bg-slate-700 transition-colors"
                        onClick={() => {
                          const newOrder = sortBy === 'AccountNumber' && sortOrder === 'ASC' ? 'DESC' : 'ASC'
                          handleSortChange('AccountNumber', newOrder)
                        }}
                      >
                        <div className="flex items-center gap-1">
                          Customer
                          {sortBy === 'AccountNumber' && (
                            <span className="text-xs">
                              {sortOrder === 'ASC' ? '↑' : '↓'}
                            </span>
                          )}
                        </div>
                      </th>
                      <th 
                        className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider cursor-pointer hover:bg-slate-700 transition-colors"
                        onClick={() => {
                          const newOrder = sortBy === 'territory_name' && sortOrder === 'ASC' ? 'DESC' : 'ASC'
                          handleSortChange('territory_name', newOrder)
                        }}
                      >
                        <div className="flex items-center gap-1">
                          Territory
                          {sortBy === 'territory_name' && (
                            <span className="text-xs">
                              {sortOrder === 'ASC' ? '↑' : '↓'}
                            </span>
                          )}
                        </div>
                      </th>
                      <th 
                        className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider cursor-pointer hover:bg-slate-700 transition-colors"
                        onClick={() => {
                          const newOrder = sortBy === 'TotalDue' && sortOrder === 'ASC' ? 'DESC' : 'ASC'
                          handleSortChange('TotalDue', newOrder)
                        }}
                      >
                        <div className="flex items-center gap-1">
                          Total
                          {sortBy === 'TotalDue' && (
                            <span className="text-xs">
                              {sortOrder === 'ASC' ? '↑' : '↓'}
                            </span>
                          )}
                        </div>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {invoices.map((invoice) => (
                      <tr key={invoice.SalesOrderID} className="hover:bg-slate-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-slate-900">
                            {invoice.SalesOrderNumber}
                          </div>
                          <div className="text-sm text-slate-500">
                            ID: {invoice.SalesOrderID}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">
                          {formatDate(invoice.OrderDate)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">
                          {invoice.AccountNumber || 'N/A'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">
                          {invoice.territory_name || 'N/A'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900">
                          {formatCurrency(invoice.TotalDue)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <Button
                            size="sm"
                            onClick={() => handleViewInvoice(invoice.SalesOrderID)}
                          >
                            View Details
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {/* Pagination */}
              {pagination && pagination.total_pages > 1 && (
                <div className="bg-white px-6 py-4 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 flex justify-between sm:hidden">
                      <Button
                        variant="outline"
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={!pagination.has_previous}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={!pagination.has_next}
                      >
                        Next
                      </Button>
                    </div>
                    <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm text-slate-700">
                          Showing{' '}
                          <span className="font-medium">
                            {((currentPage - 1) * pagination.limit) + 1}
                          </span>{' '}
                          to{' '}
                          <span className="font-medium">
                            {Math.min(currentPage * pagination.limit, pagination.total_count)}
                          </span>{' '}
                          of{' '}
                          <span className="font-medium">{pagination.total_count}</span>{' '}
                          results
                        </p>
                      </div>
                      <div>
                        <nav className="relative z-0 inline-flex  shadow-sm -space-x-px" aria-label="Pagination">
                          <Button
                            variant="outline"
                            onClick={() => handlePageChange(currentPage - 1)}
                            disabled={!pagination.has_previous}
                            className="relative inline-flex items-center px-2 py-2  border border-slate-300 bg-white text-sm font-medium text-slate-500 hover:bg-slate-50"
                          >
                            <span className="sr-only">Previous</span>
                            ←
                          </Button>
                          
                          {/* Page numbers */}
                          {(() => {
                            const pages = []
                            const startPage = Math.max(1, currentPage - 2)
                            const endPage = Math.min(pagination.total_pages, currentPage + 2)
                            
                            for (let i = startPage; i <= endPage; i++) {
                              pages.push(
                                <Button
                                  key={i}
                                  variant={i === currentPage ? "default" : "outline"}
                                  onClick={() => handlePageChange(i)}
                                  className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                                    i === currentPage
                                      ? 'z-10 bg-light-teal border-light-teal text-slate-800'
                                      : 'bg-white border-slate-300 text-slate-500 hover:bg-slate-50'
                                  }`}
                                >
                                  {i}
                                </Button>
                              )
                            }
                            return pages
                          })()}
                          
                          <Button
                            variant="outline"
                            onClick={() => handlePageChange(currentPage + 1)}
                            disabled={!pagination.has_next}
                            className="relative inline-flex items-center px-2 py-2  border border-slate-300 bg-white text-sm font-medium text-slate-500 hover:bg-slate-50"
                          >
                            <span className="sr-only">Next</span>
                            →
                          </Button>
                        </nav>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
