import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Flex, HStack, VStack, Text, Icon, Button, Badge,
  Table, Thead, Tbody, Tr, Th, Td,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, FormErrorMessage,
  Input, Select, Textarea, Grid, GridItem, Tabs, TabList, Tab, TabPanels, TabPanel,
  useDisclosure, useToast, Divider,
} from '@chakra-ui/react';
import { MdAdd, MdEdit, MdDelete, MdVisibility, MdPeople, MdRestore, MdSearch } from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import { PageHeader, StatusBadge, SearchBar, FilterSelect, ConfirmDialog, EmptyState, LoadingState, Card } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';

const EMPTY_FORM = {
  full_name: '', phone: '', address: '', area: '',
  customer_type: 'Residential', service_type: 'Water Supply',
  outstanding_balance: 0, payment_preference: 'Cash', notes: '', status: 'Active',
};

const CUSTOMER_TYPES = ['Residential', 'Commercial', 'Government', 'Construction Site'];
const SERVICE_TYPES  = ['Water Supply', 'Sewage Disposal', 'Both'];
const PAY_PREFS      = ['Cash', 'Bank Transfer', 'Mobile Money'];
const STATUSES       = ['Active', 'Suspended', 'Blacklisted'];
const SERVICE_COLORS = { 'Water Supply': 'blue', 'Sewage Disposal': 'purple', 'Both': 'teal' };
const TYPE_COLORS    = { Residential: 'green', Commercial: 'orange', Government: 'blue', 'Construction Site': 'yellow' };

function CustomerForm({ form, setForm, errors, onSubmit, onClose, loading, isEdit }) {
  const handleChange = (field, val) => setForm(p => ({ ...p, [field]: val }));

  return (
    <>
      <ModalHeader>{isEdit ? 'Edit Customer' : 'Add New Customer'}</ModalHeader>
      <ModalCloseButton />
      <ModalBody>
        <Grid templateColumns="repeat(2, 1fr)" gap={4}>
          <GridItem colSpan={2}>
            <FormControl isInvalid={!!errors.full_name} isRequired>
              <FormLabel fontSize="sm">Full Name</FormLabel>
              <Input value={form.full_name} onChange={e => handleChange('full_name', e.target.value)} placeholder="Customer full name" />
              <FormErrorMessage>{errors.full_name}</FormErrorMessage>
            </FormControl>
          </GridItem>

          <FormControl isInvalid={!!errors.phone}>
            <FormLabel fontSize="sm">Phone Number</FormLabel>
            <Input value={form.phone} onChange={e => handleChange('phone', e.target.value)} placeholder="+232 76 000 000" />
          </FormControl>

          <FormControl>
            <FormLabel fontSize="sm">Area / Location</FormLabel>
            <Input value={form.area} onChange={e => handleChange('area', e.target.value)} placeholder="e.g. Freetown West" />
          </FormControl>

          <GridItem colSpan={2}>
            <FormControl>
              <FormLabel fontSize="sm">Address</FormLabel>
              <Input value={form.address} onChange={e => handleChange('address', e.target.value)} placeholder="Full delivery address" />
            </FormControl>
          </GridItem>

          <FormControl>
            <FormLabel fontSize="sm">Customer Type</FormLabel>
            <Select value={form.customer_type} onChange={e => handleChange('customer_type', e.target.value)}>
              {CUSTOMER_TYPES.map(t => <option key={t}>{t}</option>)}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel fontSize="sm">Service Type</FormLabel>
            <Select value={form.service_type} onChange={e => handleChange('service_type', e.target.value)}>
              {SERVICE_TYPES.map(t => <option key={t}>{t}</option>)}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel fontSize="sm">Payment Preference</FormLabel>
            <Select value={form.payment_preference} onChange={e => handleChange('payment_preference', e.target.value)}>
              {PAY_PREFS.map(p => <option key={p}>{p}</option>)}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel fontSize="sm">Status</FormLabel>
            <Select value={form.status} onChange={e => handleChange('status', e.target.value)}>
              {STATUSES.map(s => <option key={s}>{s}</option>)}
            </Select>
          </FormControl>

          {isEdit && (
            <FormControl>
              <FormLabel fontSize="sm">Outstanding Balance</FormLabel>
              <Input type="number" value={form.outstanding_balance} onChange={e => handleChange('outstanding_balance', Number(e.target.value))} />
            </FormControl>
          )}

          <GridItem colSpan={isEdit ? 1 : 2}>
            <FormControl>
              <FormLabel fontSize="sm">Notes</FormLabel>
              <Textarea value={form.notes} onChange={e => handleChange('notes', e.target.value)} placeholder="Optional notes..." rows={2} />
            </FormControl>
          </GridItem>
        </Grid>
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" mr={3} onClick={onClose} size="sm">Cancel</Button>
        <Button colorScheme="blue" onClick={onSubmit} isLoading={loading} size="sm">
          {isEdit ? 'Save Changes' : 'Add Customer'}
        </Button>
      </ModalFooter>
    </>
  );
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [form,      setForm]      = useState(EMPTY_FORM);
  const [errors,    setErrors]    = useState({});
  const [editing,   setEditing]   = useState(null);
  const [deleting,  setDeleting]  = useState(null);
  const [saving,    setSaving]    = useState(false);
  const [search,    setSearch]    = useState('');
  const [filterStatus,  setFilterStatus]  = useState('');
  const [filterService, setFilterService] = useState('');
  const [filterType,    setFilterType]    = useState('');
  const [activeTab,     setActiveTab]     = useState(0);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDelOpen, onOpen: onDelOpen, onClose: onDelClose } = useDisclosure();
  const toast    = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { fmt }  = useSettings();

  const load = useCallback(async () => {
    setLoading(true);
    const data = await window.api.getCustomers({ search, status: filterStatus, service_type: filterService, customer_type: filterType });
    setCustomers(data || []);
    setLoading(false);
  }, [search, filterStatus, filterService, filterType]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (activeTab === 1) {
      setFilterStatus('Deleted');
    } else {
      setFilterStatus('');
    }
  }, [activeTab]);

  const validate = () => {
    const e = {};
    if (!form.full_name?.trim()) e.full_name = 'Name is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const openAdd = () => { setEditing(null); setForm(EMPTY_FORM); setErrors({}); onOpen(); };
  const openEdit = (c, ev) => { ev.stopPropagation(); setEditing(c); setForm({ ...c }); setErrors({}); onOpen(); };
  const openDelete = (c, ev) => { ev.stopPropagation(); setDeleting(c); onDelOpen(); };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    const result = editing
      ? await window.api.updateCustomer({ id: editing.id, ...form })
      : await window.api.createCustomer(form);
    setSaving(false);
    if (result.success) {
      toast({ title: editing ? 'Customer updated' : `Customer added — Account: ${result.account_number}`, status: 'success', duration: 3000, isClosable: true });
      onClose();
      load();
    } else {
      toast({ title: result.error || 'Failed to save', status: 'error', duration: 3000 });
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const result = await window.api.deleteCustomer({ id: deleting.id, user_name: user?.name });
    if (result.success) {
      const msg = deleting.status === 'Deleted' ? 'Customer permanently removed' : 'Customer moved to bin';
      toast({ title: msg, status: 'info', duration: 2000 });
      onDelClose();
      load();
    } else {
      toast({ title: 'Delete failed', description: result.error, status: 'error', duration: 4000 });
    }
  };

  const handleRestore = async (c, ev) => {
    ev.stopPropagation();
    const result = await window.api.updateCustomer({ id: c.id, status: 'Active' });
    if (result.success) {
      toast({ title: 'Customer restored', status: 'success' });
      load();
    }
  };

  return (
    <Box>
      <PageHeader
        title="Customers"
        subtitle={`${customers.length} customer${customers.length !== 1 ? 's' : ''} found`}
        action={activeTab === 0 ? openAdd : null}
        actionLabel="Add Customer"
        actionIcon={MdAdd}
      />

      <Tabs colorScheme="blue" variant="soft-rounded" index={activeTab} onChange={setActiveTab} mb={5}>
        <TabList bg="white" p={1} borderRadius="xl" border="1px solid" borderColor="gray.100" w="fit-content">
          <Tab fontSize="sm" fontWeight="600" _selected={{ bg: 'blue.600', color: 'white' }}>Active Customers</Tab>
          <Tab fontSize="sm" fontWeight="600" _selected={{ bg: 'red.600', color: 'white' }}>Deleted / Archived</Tab>
        </TabList>
      </Tabs>

      <VStack spacing={5} align="stretch">
        {/* Filters */}
        <Card>
          <HStack spacing={3} wrap="wrap">
            <SearchBar value={search} onChange={setSearch} placeholder="Search by name, account, phone..." w="280px" />
            {activeTab === 0 && <FilterSelect value={filterStatus} onChange={setFilterStatus} placeholder="All Statuses" options={STATUSES} />}
            <FilterSelect value={filterService} onChange={setFilterService} placeholder="All Services" options={SERVICE_TYPES} />
            <FilterSelect value={filterType} onChange={setFilterType} placeholder="All Types" options={CUSTOMER_TYPES} />
            {(search || filterStatus || filterService || filterType) && (
              <Button size="sm" variant="ghost" onClick={() => { setSearch(''); setFilterStatus(activeTab === 1 ? 'Deleted' : ''); setFilterService(''); setFilterType(''); }}>
                Clear Filters
              </Button>
            )}
          </HStack>
        </Card>

        {/* Table */}
        <Card p={0}>
          {loading ? <LoadingState /> : customers.length === 0 ? (
            <EmptyState 
              icon={activeTab === 0 ? MdPeople : MdDelete} 
              title={activeTab === 0 ? "No customers found" : "Recycle bin is empty"} 
              message={activeTab === 0 ? "Start by adding your first customer." : "Deleted customers will appear here."} 
              action={activeTab === 0 ? openAdd : null} 
              actionLabel="Add Customer" 
            />
          ) : (
            <Box overflowX="auto">
              <Table variant="simple">
                <Thead>
                  <Tr>
                    <Th>Account No.</Th>
                    <Th>Name</Th>
                    <Th>Phone</Th>
                    <Th>Area</Th>
                    <Th>Type</Th>
                    <Th>Service</Th>
                    <Th>Outstanding</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {customers.map(c => (
                    <Tr key={c.id} _hover={{ bg: 'blue.50' }} cursor="pointer" onClick={() => navigate(`/customers/${c.id}`)}>
                      <Td>
                        <Text fontSize="xs" fontWeight="700" color="blue.600" fontFamily="mono">{c.account_number}</Text>
                      </Td>
                      <Td>
                        <Text fontSize="sm" fontWeight="600" color="gray.800">{c.full_name}</Text>
                      </Td>
                      <Td fontSize="sm" color="gray.600">{c.phone}</Td>
                      <Td fontSize="sm" color="gray.600">{c.area || '—'}</Td>
                      <Td><Badge colorScheme={TYPE_COLORS[c.customer_type] || 'gray'} fontSize="10px">{c.customer_type}</Badge></Td>
                      <Td><Badge colorScheme={SERVICE_COLORS[c.service_type] || 'gray'} fontSize="10px">{c.service_type}</Badge></Td>
                      <Td>
                        <Text fontSize="sm" fontWeight="600" color={c.outstanding_balance > 0 ? 'red.500' : 'green.500'}>
                          {fmt(c.outstanding_balance)}
                        </Text>
                      </Td>
                      <Td><StatusBadge status={c.status} /></Td>
                      <Td>
                        <HStack spacing={1}>
                        {activeTab === 1 ? (
                          <>
                            <Button size="xs" variant="ghost" colorScheme="green" title="Restore" onClick={e => handleRestore(c, e)}>
                              <Icon as={MdRestore} />
                            </Button>
                            <Button size="xs" variant="ghost" colorScheme="red" title="Delete Permanently" onClick={e => openDelete(c, e)}>
                              <Icon as={MdDelete} />
                            </Button>
                            <Button size="xs" variant="ghost" colorScheme="blue" onClick={e => { e.stopPropagation(); navigate(`/customers/${c.id}`); }}>
                              <Icon as={MdVisibility} />
                            </Button>
                          </>
                        ) : (
                          <>
                        <Button size="xs" variant="ghost" colorScheme="blue" onClick={e => { e.stopPropagation(); navigate(`/customers/${c.id}`); }}>
                          <Icon as={MdVisibility} />
                        </Button>
                        <Button size="xs" variant="ghost" colorScheme="orange" onClick={e => openEdit(c, e)}>
                          <Icon as={MdEdit} />
                        </Button>
                        <Button size="xs" variant="ghost" colorScheme="red" onClick={e => openDelete(c, e)}>
                          <Icon as={MdDelete} />
                        </Button>
                          </>
                        )}
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
          )}
        </Card>
      </VStack>

      {/* Add/Edit modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="2xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" mx={4}>
          <CustomerForm form={form} setForm={setForm} errors={errors} onSubmit={handleSave} onClose={onClose} loading={saving} isEdit={!!editing} />
        </ModalContent>
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        isOpen={isDelOpen} onClose={onDelClose} onConfirm={handleDelete}
        title={deleting?.status === 'Deleted' ? "Permanent Delete" : "Archive Customer"}
        message={
          deleting?.status === 'Deleted' 
            ? `Are you sure? This will PERMANENTLY delete ${deleting?.full_name} and all their delivery/payment history. This cannot be undone.`
            : `Move ${deleting?.full_name} to the bin? They will be hidden from the active list but their history will be preserved.`
        }
        confirmColor="red"
      />
    </Box>
  );
}
