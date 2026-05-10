import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box, Flex, HStack, VStack, Text, Icon, Button, Badge, Grid, GridItem, Divider,
  Table, Thead, Tbody, Tr, Th, Td,
  useDisclosure, useToast, Accordion, AccordionItem, AccordionButton,
  AccordionPanel, AccordionIcon, Checkbox, Portal,
} from '@chakra-ui/react';
import {
  MdAdd, MdEdit, MdDelete, MdVisibility, MdLocalShipping,
  MdFolder, MdRefresh, MdFileDownload, MdCalendarToday,
} from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import {
  PageHeader, StatusBadge, SearchBar, FilterSelect,
  ConfirmDialog, EmptyState, LoadingState, Card, StatCard,
} from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';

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
  const [selectedIds, setSelectedIds] = useState([]);
  const [compiling,   setCompiling]   = useState(false);

  const getWeekRange = (dateStr) => {
    const d = new Date(dateStr);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
    const monday = new Date(d.setDate(diff));
    const sunday = new Date(new Date(monday).setDate(monday.getDate() + 6));
    return `${monday.toISOString().split('T')[0]} to ${sunday.toISOString().split('T')[0]}`;
  };

  const { isOpen: isDelOpen, onOpen: onDelOpen, onClose: onDelClose } = useDisclosure();
  const navigate  = useNavigate();
  const toast     = useToast();
  const { user }  = useAuth();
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
    await window.api.deleteDelivery({ id: deleting.id, user_name: user?.name });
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

  const toggleSelection = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleGroup = (items, isAllSelected) => {
    const ids = items.map(i => i.id);
    if (isAllSelected) setSelectedIds(prev => prev.filter(x => !ids.includes(x)));
    else setSelectedIds(prev => Array.from(new Set([...prev, ...ids])));
  };

  const handleCompiledDocs = async () => {
    if (selectedIds.length < 2) {
      toast({ title: 'Select at least 2 deliveries', status: 'warning' });
      return;
    }

    const customerNames = Array.from(new Set(selectedData.map(d => d.full_name)));
    if (customerNames.length > 1) {
      toast({ 
        title: 'Mixed customers selected', 
        description: 'Compilation is only available for deliveries belonging to a single client.', 
        status: 'error',
        duration: 4000
      });
      return;
    }

    setCompiling(true);
    const res = await window.api.generateCompiledDocs({ ids: selectedIds, user_name: user?.name });
    setCompiling(false);
    if (res.success) {
      toast({ title: 'Compiled documents generated!', status: 'success' });
      window.api.openFolder(res.folderPath);
      setSelectedIds([]);
    } else {
      toast({ title: 'Generation failed', description: res.error, status: 'error' });
    }
  };

  const selectedData = deliveries.filter(d => selectedIds.includes(d.id));
  const selectedSums = {
    total: selectedData.reduce((s, d) => s + d.total_amount, 0),
    paid: selectedData.reduce((s, d) => s + d.cash_received, 0),
    due: selectedData.reduce((s, d) => s + d.outstanding_balance, 0),
  };
  const selectedCustomer = selectedData.length > 0 ? selectedData[0].full_name : '';

  // Stats
  const total        = deliveries.reduce((s, d) => s + d.total_amount, 0);
  const collected    = deliveries.reduce((s, d) => s + d.cash_received, 0);
  const outstanding  = deliveries.reduce((s, d) => s + d.outstanding_balance, 0);
  const paidCount    = deliveries.filter(d => d.payment_status === 'Paid').length;

  const grouped = useMemo(() => {
    const groups = deliveries.reduce((acc, d) => {
      const key = d.account_number;
      if (!acc[key]) acc[key] = { 
        name: d.full_name, 
        account: d.account_number, 
        items: [] 
      };
      acc[key].items.push(d);
      return acc;
    }, {});
    
    // Ensure deliveries within client groups are sorted by date (newest first)
    Object.values(groups).forEach(group => {
      group.items.sort((a, b) => new Date(b.delivery_date) - new Date(a.delivery_date));
    });

    return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name));
  }, [deliveries]);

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
      <Box>
        {loading ? <LoadingState /> : deliveries.length === 0 ? (
          <EmptyState
            icon={MdLocalShipping} title="No deliveries found"
            message="Create your first delivery to get started."
            action={() => navigate('/deliveries/new')} actionLabel="New Delivery"
          />
        ) : (
          <Accordion allowMultiple defaultIndex={[0]}>
            {grouped.map(client => (
              <AccordionItem key={client.account} border="none" bg="white" borderRadius="16px" mb={4} boxShadow="xs" overflow="hidden">
                {({ isExpanded }) => (<>
                <AccordionButton p={4} _hover={{ bg: 'blue.50' }}>
                  <Checkbox 
                    mr={4}
                    isChecked={client.items.every(i => selectedIds.includes(i.id))}
                    isIndeterminate={client.items.some(i => selectedIds.includes(i.id)) && !client.items.every(i => selectedIds.includes(i.id))}
                    onChange={() => toggleGroup(client.items, client.items.every(i => selectedIds.includes(i.id)))}
                    onClick={e => e.stopPropagation()}
                  />
                  <HStack flex="1" textAlign="left" spacing={4}>
                    <Icon as={MdFolder} color={isExpanded ? "blue.400" : "orange.400"} boxSize={6} />
                    <Box>
                      <Text fontWeight="800" fontSize="md" color="gray.800">{client.name}</Text>
                      <Text fontSize="xs" color="gray.500" fontFamily="mono">{client.account}</Text>
                    </Box>
                    <Badge colorScheme="blue" borderRadius="full" px={2} fontSize="10px">{client.items.length} Deliveries</Badge>
                    <Badge colorScheme="red" variant="subtle" fontSize="10px">
                      Due: {fmt(client.items.reduce((s, i) => s + i.outstanding_balance, 0))}
                    </Badge>
                  </HStack>
                  <AccordionIcon />
                </AccordionButton>
                <AccordionPanel p={0} borderTop="1px solid" borderColor="gray.50">
                  <Box overflowX="auto">
                    <Table variant="simple" size="sm">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th width="40px"></Th>
                          <Th>Delivery No.</Th>
                          <Th>Date</Th>
                          <Th>Vehicle</Th>
                          <Th>Driver</Th>
                          <Th>Service</Th>
                          <Th>Trips</Th>
                          <Th>Qty (L)</Th>
                          <Th>Total</Th>
                          <Th>Received</Th>
                          <Th>Outstanding</Th>
                          <Th>Status</Th>
                          <Th textAlign="right">Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {(() => {
                          let lastWeek = null;
                          const renderedRows = [];
                          
                          client.items.forEach(d => {
                            const week = getWeekRange(d.delivery_date);
                            
                            if (week !== lastWeek) {
                              lastWeek = week;
                              const weekItems = client.items.filter(i => getWeekRange(i.delivery_date) === week);
                              const isAllWeekSelected = weekItems.every(i => selectedIds.includes(i.id));
                              const isAnyWeekSelected = weekItems.some(i => selectedIds.includes(i.id));
                              
                              renderedRows.push(
                                <Tr key={`week-${week}-${client.account}`} bg="gray.50">
                                  <Td>
                                    <Checkbox 
                                      isChecked={isAllWeekSelected}
                                      isIndeterminate={isAnyWeekSelected && !isAllWeekSelected}
                                      onChange={() => toggleGroup(weekItems, isAllWeekSelected)}
                                    />
                                  </Td>
                                  <Td colSpan={12} py={1.5}>
                                    <HStack spacing={2}>
                                      <Icon as={MdCalendarToday} color="blue.500" boxSize={3.5} />
                                      <Text fontSize="xs" fontWeight="800" color="blue.700" textTransform="uppercase" letterSpacing="wider">
                                        Week: {week}
                                      </Text>
                                    </HStack>
                                  </Td>
                                </Tr>
                              );
                            }
                            
                            renderedRows.push(
                              <Tr key={d.id} _hover={{ bg: 'blue.50' }} cursor="pointer" onClick={() => navigate(`/deliveries/${d.id}`)}>
                                <Td onClick={e => e.stopPropagation()}>
                                  <Checkbox 
                                    isChecked={selectedIds.includes(d.id)} 
                                    onChange={() => toggleSelection(d.id)}
                                  />
                                </Td>
                                <Td>
                                  <Text fontSize="xs" fontWeight="700" color="blue.600" fontFamily="mono">{d.delivery_number}</Text>
                                </Td>
                                <Td fontSize="xs" color="gray.600" whiteSpace="nowrap">{d.delivery_date}</Td>
                                <Td fontSize="xs" color="gray.600">{d.vehicle_number || '—'}</Td>
                                <Td fontSize="xs" color="gray.600" maxW="100px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">{d.driver_name || '—'}</Td>
                                <Td>
                                  <Badge colorScheme={d.service_type === 'Water Supply' ? 'blue' : 'purple'} fontSize="10px">
                                    {d.service_type === 'Water Supply' ? '💧' : '🔵'} {d.service_type}
                                  </Badge>
                                </Td>
                                <Td fontSize="xs" textAlign="center">{d.number_of_trips || 1}</Td>
                                <Td fontSize="xs" fontWeight="500">{(d.quantity_litres || 0).toLocaleString()}</Td>
                                <Td fontSize="xs" fontWeight="600" color="gray.700">{fmt(d.total_amount)}</Td>
                                <Td fontSize="xs" fontWeight="600" color="green.600">{fmt(d.cash_received)}</Td>
                                <Td fontSize="xs" fontWeight="600" color={d.outstanding_balance > 0 ? 'red.500' : 'gray.400'}>
                                  {fmt(d.outstanding_balance)}
                                </Td>
                                <Td><StatusBadge status={d.payment_status} /></Td>
                                <Td>
                                  <HStack spacing={1} justify="flex-end">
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
                            );
                          });
                          return renderedRows;
                        })()}
                      </Tbody>
                    </Table>
                  </Box>
                </AccordionPanel>
              </>)}</AccordionItem>
            ))}
          </Accordion>
        )}
      </Box>

      {/* Floating Selection Bar */}
      {selectedIds.length > 0 && (
        <Portal>
          <Box
            position="fixed" bottom="20px" left="50%" transform="translateX(-50%)"
            bg="gray.900" color="white" px={6} py={4} borderRadius="20px"
            boxShadow="0 10px 30px rgba(0,0,0,0.4)" zIndex={1000}
            minW="600px"
          >
            <Flex justify="space-between" align="center">
              <HStack spacing={6}>
                <VStack align="flex-start" spacing={0}>
                  <HStack spacing={2}>
                    <Text fontSize="xs" color="blue.300" fontWeight="bold">{selectedCustomer}</Text>
                    <Text fontSize="xs" color="gray.400">({selectedIds.length} items)</Text>
                  </HStack>
                  <Text fontWeight="800" fontSize="lg">{fmt(selectedSums.total)}</Text>
                </VStack>
                <Divider orientation="vertical" h="30px" borderColor="gray.700" />
                <VStack align="flex-start" spacing={0}>
                  <Text fontSize="xs" color="gray.400">Total Outstanding</Text>
                  <Text fontWeight="800" fontSize="lg" color="red.300">{fmt(selectedSums.due)}</Text>
                </VStack>
              </HStack>
              <HStack spacing={3}>
                <Button variant="ghost" size="sm" color="white" _hover={{ bg: 'whiteAlpha.200' }} onClick={() => setSelectedIds([])}>
                  Clear
                </Button>
                <Button colorScheme="blue" size="md" borderRadius="12px" leftIcon={<Icon as={MdFileDownload} />} isLoading={compiling} onClick={handleCompiledDocs}>
                  Generate Compiled Bill
                </Button>
              </HStack>
            </Flex>
          </Box>
        </Portal>
      )}

      <ConfirmDialog
        isOpen={isDelOpen} onClose={onDelClose} onConfirm={handleDelete}
        title="Delete Delivery"
        message={`Delete delivery ${deleting?.delivery_number}? The customer's outstanding balance will be adjusted.`}
      />
    </Box>
  );
}
