import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Flex, HStack, Text, Icon, Button, Badge, Grid, GridItem,
  Table, Thead, Tbody, Tr, Th, Td,
  useDisclosure, useToast,
} from '@chakra-ui/react';
import {
  MdAdd, MdEdit, MdDelete, MdVisibility, MdLocalShipping,
  MdFolder, MdRefresh, MdFileDownload,
} from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import {
  PageHeader, StatusBadge, SearchBar, FilterSelect,
  ConfirmDialog, EmptyState, LoadingState, Card, StatCard,
} from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';

const PAYMENT_STATUSES = ['Paid', 'Partial', 'Unpaid'];
const SERVICE_TYPES    = ['Water Supply', 'Sewage Disposal'];

export default function DeliveriesPage() {
  const [deliveries,  setDeliveries]  = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [deleting,    setDeleting]    = useState(null);
  const [search,      setSearch]      = useState('');
  const [filterPay,   setFilterPay]   = useState('');
  const [filterSvc,   setFilterSvc]   = useState('');
  const [dateFrom,    setDateFrom]    = useState('');
  const [dateTo,      setDateTo]      = useState('');
  const { isOpen: isDelOpen, onOpen: onDelOpen, onClose: onDelClose } = useDisclosure();
  const navigate  = useNavigate();
  const toast     = useToast();
  const { fmt }   = useSettings();

  const load = useCallback(async () => {
    setLoading(true);
    const data = await window.api.getDeliveries({
      search, payment_status: filterPay, service_type: filterSvc, date_from: dateFrom, date_to: dateTo,
    });
    setDeliveries(data || []);
    setLoading(false);
  }, [search, filterPay, filterSvc, dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  const openDelete = (d, ev) => { ev.stopPropagation(); setDeleting(d); onDelOpen(); };

  const handleDelete = async () => {
    await window.api.deleteDelivery(deleting.id);
    toast({ title: 'Delivery deleted', status: 'info', duration: 2000 });
    onDelClose();
    load();
  };

  const regenerate = async (d, ev) => {
    ev.stopPropagation();
    toast({ title: 'Regenerating files...', status: 'loading', duration: 2000 });
    const res = await window.api.regenerateFiles(d.id);
    if (res.success) toast({ title: 'Files regenerated', status: 'success', duration: 2000 });
  };

  const openFolder = (d, ev) => {
    ev.stopPropagation();
    if (d.export_folder) window.api.openFolder(d.export_folder);
    else toast({ title: 'No export folder found. Regenerate files.', status: 'warning', duration: 2500 });
  };

  const exportCSV = () => {
    if (!deliveries.length) return;
    const headers = ['Delivery No.','Date','Customer','Account','Vehicle','Driver','Service','Quantity(L)','Unit Price','Total','Cash Received','Outstanding','Payment Status','Location'];
    const rows = deliveries.map(d => [
      d.delivery_number, d.delivery_date, d.full_name, d.account_number,
      d.vehicle_number || '', d.driver_name || '', d.service_type,
      d.quantity_litres, d.unit_price, d.total_amount,
      d.cash_received, d.outstanding_balance, d.payment_status, d.delivery_location || '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',')).join('\n');
    window.api.exportReportCSV({ data: csv, filename: `deliveries-export-${Date.now()}.csv` }).then(() =>
      toast({ title: 'CSV exported to Reports folder', status: 'success', duration: 2000 })
    );
  };

  const clearFilters = () => { setSearch(''); setFilterPay(''); setFilterSvc(''); setDateFrom(''); setDateTo(''); };
  const hasFilters   = search || filterPay || filterSvc || dateFrom || dateTo;

  // Stats
  const total        = deliveries.reduce((s, d) => s + d.total_amount, 0);
  const collected    = deliveries.reduce((s, d) => s + d.cash_received, 0);
  const outstanding  = deliveries.reduce((s, d) => s + d.outstanding_balance, 0);
  const paidCount    = deliveries.filter(d => d.payment_status === 'Paid').length;

  return (
    <Box>
      <PageHeader
        title="Deliveries"
        subtitle={`${deliveries.length} deliveries found`}
        action={() => navigate('/deliveries/new')}
        actionLabel="New Delivery"
        actionIcon={MdAdd}
        extraActions={
          <Button size="sm" variant="outline" leftIcon={<Icon as={MdFileDownload} />} onClick={exportCSV}>Export CSV</Button>
        }
      />

      {/* Summary stats */}
      <Grid templateColumns="repeat(4, 1fr)" gap={4} mb={5}>
        <StatCard label="Total Revenue"  value={fmt(total)}       icon={MdLocalShipping} color="blue"   />
        <StatCard label="Cash Collected" value={fmt(collected)}   icon={MdLocalShipping} color="green"  />
        <StatCard label="Outstanding"    value={fmt(outstanding)} icon={MdLocalShipping} color="orange" />
        <StatCard label="Fully Paid"     value={`${paidCount} / ${deliveries.length}`} icon={MdLocalShipping} color="purple" />
      </Grid>

      {/* Filters */}
      <Card mb={5}>
        <Flex wrap="wrap" gap={3} align="flex-end">
          <SearchBar value={search} onChange={setSearch} placeholder="Delivery no., customer, account..." w="260px" />
          <FilterSelect value={filterPay} onChange={setFilterPay} placeholder="Payment Status" options={PAYMENT_STATUSES} />
          <FilterSelect value={filterSvc} onChange={setFilterSvc} placeholder="Service Type" options={SERVICE_TYPES} />
          <Box>
            <Text fontSize="xs" color="gray.500" mb={1}>From</Text>
            <input
              type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
              style={{ height: '36px', padding: '0 8px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '14px', background: 'white' }}
            />
          </Box>
          <Box>
            <Text fontSize="xs" color="gray.500" mb={1}>To</Text>
            <input
              type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              style={{ height: '36px', padding: '0 8px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '14px', background: 'white' }}
            />
          </Box>
          {hasFilters && <Button size="sm" variant="ghost" onClick={clearFilters}>Clear</Button>}
        </Flex>
      </Card>

      {/* Table */}
      <Card p={0}>
        {loading ? <LoadingState /> : deliveries.length === 0 ? (
          <EmptyState
            icon={MdLocalShipping} title="No deliveries found"
            message="Create your first delivery to get started."
            action={() => navigate('/deliveries/new')} actionLabel="New Delivery"
          />
        ) : (
          <Box overflowX="auto">
            <Table variant="simple">
              <Thead>
                <Tr>
                  <Th>Delivery No.</Th>
                  <Th>Date</Th>
                  <Th>Customer</Th>
                  <Th>Account</Th>
                  <Th>Vehicle</Th>
                  <Th>Driver</Th>
                  <Th>Service</Th>
                  <Th>Qty (L)</Th>
                  <Th>Total</Th>
                  <Th>Received</Th>
                  <Th>Outstanding</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {deliveries.map(d => (
                  <Tr key={d.id} _hover={{ bg: 'blue.50' }} cursor="pointer" onClick={() => navigate(`/deliveries/${d.id}`)}>
                    <Td>
                      <Text fontSize="xs" fontWeight="700" color="blue.600" fontFamily="mono">{d.delivery_number}</Text>
                    </Td>
                    <Td fontSize="xs" color="gray.600" whiteSpace="nowrap">{d.delivery_date}</Td>
                    <Td>
                      <Text fontSize="sm" fontWeight="600" color="gray.800" maxW="130px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">{d.full_name}</Text>
                    </Td>
                    <Td fontSize="xs" fontFamily="mono" color="gray.500">{d.account_number}</Td>
                    <Td fontSize="xs" color="gray.600">{d.vehicle_number || '—'}</Td>
                    <Td fontSize="xs" color="gray.600" maxW="100px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">{d.driver_name || '—'}</Td>
                    <Td>
                      <Badge colorScheme={d.service_type === 'Water Supply' ? 'blue' : 'purple'} fontSize="10px">
                        {d.service_type === 'Water Supply' ? '💧' : '🔵'} {d.service_type}
                      </Badge>
                    </Td>
                    <Td fontSize="xs" fontWeight="500">{(d.quantity_litres || 0).toLocaleString()}</Td>
                    <Td fontSize="xs" fontWeight="600" color="gray.700">{fmt(d.total_amount)}</Td>
                    <Td fontSize="xs" fontWeight="600" color="green.600">{fmt(d.cash_received)}</Td>
                    <Td fontSize="xs" fontWeight="600" color={d.outstanding_balance > 0 ? 'red.500' : 'gray.400'}>
                      {fmt(d.outstanding_balance)}
                    </Td>
                    <Td><StatusBadge status={d.payment_status} /></Td>
                    <Td>
                      <HStack spacing={1}>
                        <Button size="xs" variant="ghost" colorScheme="blue" title="View" onClick={e => { e.stopPropagation(); navigate(`/deliveries/${d.id}`); }}>
                          <Icon as={MdVisibility} />
                        </Button>
                        <Button size="xs" variant="ghost" colorScheme="purple" title="Open Folder" onClick={e => openFolder(d, e)}>
                          <Icon as={MdFolder} />
                        </Button>
                        <Button size="xs" variant="ghost" colorScheme="teal" title="Regenerate Files" onClick={e => regenerate(d, e)}>
                          <Icon as={MdRefresh} />
                        </Button>
                        <Button size="xs" variant="ghost" colorScheme="red" title="Delete" onClick={e => openDelete(d, e)}>
                          <Icon as={MdDelete} />
                        </Button>
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Card>

      <ConfirmDialog
        isOpen={isDelOpen} onClose={onDelClose} onConfirm={handleDelete}
        title="Delete Delivery"
        message={`Delete delivery ${deleting?.delivery_number}? The customer's outstanding balance will be adjusted.`}
      />
    </Box>
  );
}
