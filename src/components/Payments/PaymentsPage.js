import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Flex, HStack, VStack, Grid, GridItem, Text, Icon, Button, Badge,
  Table, Thead, Tbody, Tr, Th, Td, Divider,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Input, Select, Textarea,
  useDisclosure, useToast,
} from '@chakra-ui/react';
import { MdAdd, MdPayment, MdCalendarToday, MdDirectionsCar, MdPerson, MdFileDownload } from 'react-icons/md';
import { PageHeader, StatusBadge, SearchBar, FilterSelect, EmptyState, LoadingState, Card, StatCard, SectionTitle } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Mobile Money'];

export default function PaymentsPage() {
  const [payments,    setPayments]    = useState([]);
  const [summary,     setSummary]     = useState(null);
  const [customers,   setCustomers]   = useState([]);
  const [deliveries,  setDeliveries]  = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [filterMethod,setFilterMethod]= useState('');
  const [dateFrom,    setDateFrom]    = useState('');
  const [dateTo,      setDateTo]      = useState('');
  const [selectedDate,setSelectedDate]= useState(new Date().toISOString().split('T')[0]);
  const [form, setForm] = useState({ customer_id: '', delivery_id: '', amount_paid: '', payment_method: 'Cash', received_by: '', notes: '', payment_date: new Date().toISOString().split('T')[0] });
  const [saving, setSaving] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast   = useToast();
  const { fmt } = useSettings();
  const { user } = useAuth();

  const load = useCallback(async () => {
    setLoading(true);
    const [p, s, c, d] = await Promise.all([
      window.api.getPayments({ search, date_from: dateFrom, date_to: dateTo, method: filterMethod }),
      window.api.getDailySummary(selectedDate),
      window.api.getCustomers({}),
      window.api.getDeliveries({}),
    ]);
    setPayments(p || []);
    setSummary(s);
    setCustomers(c || []);
    setDeliveries(d || []);
    setLoading(false);
  }, [search, dateFrom, dateTo, filterMethod, selectedDate]);

  useEffect(() => { load(); }, [load]);

  const hc = (f, v) => setForm(p => ({ ...p, [f]: v }));

  const handleCustomerChange = (customerId) => {
    hc('customer_id', customerId);
    hc('delivery_id', '');
  };

  const customerDeliveries = deliveries.filter(d =>
    String(d.customer_id) === String(form.customer_id) && d.outstanding_balance > 0
  );

  const handleSave = async () => {
    if (!form.customer_id || !form.amount_paid || Number(form.amount_paid) <= 0) {
      toast({ title: 'Customer and amount are required', status: 'warning', duration: 2000 }); return;
    }
    setSaving(true);
    const result = await window.api.createPayment({
      ...form,
      customer_id:  Number(form.customer_id),
      delivery_id:  form.delivery_id ? Number(form.delivery_id) : null,
      amount_paid:  Number(form.amount_paid),
      received_by:  form.received_by || user?.name || '',
    });
    setSaving(false);
    if (result.success) {
      toast({ title: 'Payment recorded', status: 'success', duration: 2500 });
      onClose();
      setForm({ customer_id: '', delivery_id: '', amount_paid: '', payment_method: 'Cash', received_by: '', notes: '', payment_date: new Date().toISOString().split('T')[0] });
      load();
    } else {
      toast({ title: result.error || 'Failed', status: 'error', duration: 3000 });
    }
  };

  const exportCSV = () => {
    if (!payments.length) return;
    const headers = ['Payment Ref','Customer','Account','Delivery','Method','Amount','Received By','Date','Notes'];
    const rows = payments.map(p => [p.payment_ref, p.full_name, p.account_number, p.delivery_number || '', p.payment_method, p.amount_paid, p.received_by || '', p.payment_date, p.notes || '']);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',')).join('\n');
    window.api.exportReportCSV({ data: csv, filename: `payments-export-${Date.now()}.csv` }).then(() =>
      toast({ title: 'CSV exported', status: 'success', duration: 2000 })
    );
  };

  const totalCash   = payments.filter(p => p.payment_method === 'Cash').reduce((s, p) => s + p.amount_paid, 0);
  const totalMobile = payments.filter(p => p.payment_method === 'Mobile Money').reduce((s, p) => s + p.amount_paid, 0);
  const totalBank   = payments.filter(p => p.payment_method === 'Bank Transfer').reduce((s, p) => s + p.amount_paid, 0);
  const grandTotal  = payments.reduce((s, p) => s + p.amount_paid, 0);

  return (
    <Box>
      <PageHeader
        title="Payments"
        subtitle={`${payments.length} payments found`}
        action={onOpen}
        actionLabel="Record Payment"
        actionIcon={MdAdd}
        extraActions={
          <Button size="sm" variant="outline" leftIcon={<Icon as={MdFileDownload} />} onClick={exportCSV}>Export CSV</Button>
        }
      />

      {/* Stats */}
      <Grid templateColumns="repeat(4, 1fr)" gap={4} mb={5}>
        <StatCard label="Total Collected" value={fmt(grandTotal)} icon={MdPayment} color="green" />
        <StatCard label="Cash" value={fmt(totalCash)} icon={MdPayment} color="blue" />
        <StatCard label="Mobile Money" value={fmt(totalMobile)} icon={MdPayment} color="orange" />
        <StatCard label="Bank Transfer" value={fmt(totalBank)} icon={MdPayment} color="purple" />
      </Grid>

      {/* Daily summary */}
      <Card mb={5}>
        <Flex justify="space-between" align="center" mb={4}>
          <SectionTitle>Daily Cash Summary</SectionTitle>
          <HStack>
            <Text fontSize="xs" color="gray.500">Select date:</Text>
            <input
              type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)}
              style={{ height: '32px', padding: '0 8px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '13px' }}
            />
          </HStack>
        </Flex>
        {summary ? (
          <Grid templateColumns="repeat(3, 1fr)" gap={4}>
            <Box bg="green.50" borderRadius="12px" p={4} textAlign="center">
              <Text fontSize="xs" color="green.600" fontWeight="600">Total Collected</Text>
              <Text fontSize="2xl" fontWeight="800" color="green.700">{fmt(summary.total || 0)}</Text>
            </Box>
            <Box gridColumn="span 2">
              <Grid templateColumns="repeat(2,1fr)" gap={3}>
                {(summary.byMethod || []).map(m => (
                  <HStack key={m.payment_method} bg="gray.50" borderRadius="10px" p={3} justify="space-between">
                    <VStack align="flex-start" spacing={0}>
                      <Text fontSize="xs" color="gray.500">{m.payment_method}</Text>
                      <Text fontSize="sm" fontWeight="700" color="gray.700">{fmt(m.total || 0)}</Text>
                    </VStack>
                    <Badge colorScheme={m.payment_method === 'Cash' ? 'green' : m.payment_method === 'Mobile Money' ? 'orange' : 'blue'}>{m.count} payments</Badge>
                  </HStack>
                ))}
                {(summary.byDriver || []).map(d => (
                  <HStack key={d.driver_name} bg="blue.50" borderRadius="10px" p={3} justify="space-between">
                    <VStack align="flex-start" spacing={0}>
                      <Text fontSize="xs" color="blue.500">{d.driver_name || 'No Driver'}</Text>
                      <Text fontSize="sm" fontWeight="700" color="blue.700">{fmt(d.collected || 0)}</Text>
                    </VStack>
                    <Badge colorScheme="blue">{d.deliveries} trips</Badge>
                  </HStack>
                ))}
              </Grid>
            </Box>
          </Grid>
        ) : <LoadingState message="Loading summary..." />}
      </Card>

      {/* Filters */}
      <Card mb={5}>
        <Flex wrap="wrap" gap={3} align="flex-end">
          <SearchBar value={search} onChange={setSearch} placeholder="Ref, customer, account..." w="250px" />
          <FilterSelect value={filterMethod} onChange={setFilterMethod} placeholder="All Methods" options={PAYMENT_METHODS} />
          <Box>
            <Text fontSize="xs" color="gray.500" mb={1}>From</Text>
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={{ height:'36px', padding:'0 8px', borderRadius:'8px', border:'1px solid #E2E8F0', fontSize:'14px' }} />
          </Box>
          <Box>
            <Text fontSize="xs" color="gray.500" mb={1}>To</Text>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={{ height:'36px', padding:'0 8px', borderRadius:'8px', border:'1px solid #E2E8F0', fontSize:'14px' }} />
          </Box>
          {(search || filterMethod || dateFrom || dateTo) && <Button size="sm" variant="ghost" onClick={() => { setSearch(''); setFilterMethod(''); setDateFrom(''); setDateTo(''); }}>Clear</Button>}
        </Flex>
      </Card>

      {/* Table */}
      <Card p={0}>
        {loading ? <LoadingState /> : payments.length === 0 ? (
          <EmptyState icon={MdPayment} title="No payments found" message="Record a payment to get started." action={onOpen} actionLabel="Record Payment" />
        ) : (
          <Box overflowX="auto">
            <Table variant="simple">
              <Thead>
                <Tr>
                  <Th>Ref</Th>
                  <Th>Customer</Th>
                  <Th>Account</Th>
                  <Th>Delivery</Th>
                  <Th>Method</Th>
                  <Th>Amount</Th>
                  <Th>Received By</Th>
                  <Th>Date</Th>
                  <Th>Notes</Th>
                </Tr>
              </Thead>
              <Tbody>
                {payments.map(p => (
                  <Tr key={p.id} _hover={{ bg: 'green.50' }}>
                    <Td fontWeight="700" fontSize="xs" color="green.600" fontFamily="mono">{p.payment_ref}</Td>
                    <Td fontSize="sm" fontWeight="500" maxW="130px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">{p.full_name}</Td>
                    <Td fontSize="xs" fontFamily="mono" color="gray.500">{p.account_number}</Td>
                    <Td fontSize="xs" color="blue.500">{p.delivery_number || '—'}</Td>
                    <Td>
                      <Badge fontSize="10px" colorScheme={p.payment_method === 'Cash' ? 'green' : p.payment_method === 'Mobile Money' ? 'orange' : 'blue'}>
                        {p.payment_method}
                      </Badge>
                    </Td>
                    <Td fontSize="sm" fontWeight="700" color="green.600">{fmt(p.amount_paid)}</Td>
                    <Td fontSize="xs" color="gray.600">{p.received_by || '—'}</Td>
                    <Td fontSize="xs" color="gray.500" whiteSpace="nowrap">{p.payment_date}</Td>
                    <Td fontSize="xs" color="gray.400" maxW="120px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">{p.notes || '—'}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Card>

      {/* Record Payment Modal */}
      <Modal isOpen={isOpen} onClose={onClose} isCentered size="lg">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" mx={4}>
          <ModalHeader>Record Payment</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel fontSize="sm">Customer</FormLabel>
                <Select value={form.customer_id} onChange={e => handleCustomerChange(e.target.value)} placeholder="— Select Customer —">
                  {customers.map(c => <option key={c.id} value={c.id}>{c.full_name} — {c.account_number}</option>)}
                </Select>
              </FormControl>

              {form.customer_id && (
                <FormControl>
                  <FormLabel fontSize="sm">Link to Delivery (optional)</FormLabel>
                  <Select value={form.delivery_id} onChange={e => hc('delivery_id', e.target.value)} placeholder="— General Payment —">
                    {customerDeliveries.map(d => (
                      <option key={d.id} value={d.id}>{d.delivery_number} — Outstanding: {fmt(d.outstanding_balance)}</option>
                    ))}
                  </Select>
                </FormControl>
              )}

              <Grid templateColumns="1fr 1fr" gap={4} w="full">
                <FormControl isRequired>
                  <FormLabel fontSize="sm">Amount ({fmt('').split(' ')[0]})</FormLabel>
                  <Input type="number" value={form.amount_paid} onChange={e => hc('amount_paid', e.target.value)} placeholder="0" min={0} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Payment Date</FormLabel>
                  <Input type="date" value={form.payment_date} onChange={e => hc('payment_date', e.target.value)} />
                </FormControl>
              </Grid>

              <Grid templateColumns="1fr 1fr" gap={4} w="full">
                <FormControl>
                  <FormLabel fontSize="sm">Payment Method</FormLabel>
                  <Select value={form.payment_method} onChange={e => hc('payment_method', e.target.value)}>
                    {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Received By</FormLabel>
                  <Input value={form.received_by || user?.name || ''} onChange={e => hc('received_by', e.target.value)} />
                </FormControl>
              </Grid>

              <FormControl>
                <FormLabel fontSize="sm">Notes</FormLabel>
                <Textarea value={form.notes} onChange={e => hc('notes', e.target.value)} rows={2} placeholder="Optional notes..." />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" mr={3} onClick={onClose} size="sm">Cancel</Button>
            <Button colorScheme="green" onClick={handleSave} isLoading={saving} size="sm">Record Payment</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
