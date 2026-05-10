import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Flex, HStack, VStack, Text, Icon, Button, Badge, Grid,
  Table, Thead, Tbody, Tr, Th, Td, IconButton,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Input, Select, Textarea,
  useDisclosure, useToast, Tooltip,
} from '@chakra-ui/react';
import {
  MdPayment, MdEdit, MdDelete, MdRefresh, MdSearch, MdHistory
} from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import {
  PageHeader, SearchBar, FilterSelect, ConfirmDialog,
  EmptyState, LoadingState, Card, StatCard
} from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Mobile Money'];

export default function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  
  // Edit Modal State
  const [editForm, setEditForm] = useState({ id: null, amount: '', method: 'Cash', notes: '', date: '' });
  const [saving, setSaving] = useState(false);
  
  // Delete State
  const [deleting, setDeleting] = useState(null);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDelOpen, onOpen: onDelOpen, onClose: onDelClose } = useDisclosure();
  
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { fmt, settings } = useSettings();

  const load = useCallback(async () => {
    setLoading(true);
    const data = await window.api.getPayments({
      search, method, date_from: dateFrom, date_to: dateTo,
    });
    setPayments(data || []);
    setLoading(false);
  }, [search, method, dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  const openEdit = (p) => {
    setEditForm({
      id: p.id,
      amount: p.amount_paid,
      method: p.payment_method,
      notes: p.notes || '',
      date: p.payment_date
    });
    onOpen();
  };

  const handleUpdate = async () => {
    if (!editForm.amount || Number(editForm.amount) <= 0) {
      toast({ title: 'Enter a valid amount', status: 'warning' });
      return;
    }
    setSaving(true);
    const result = await window.api.updatePayment({
      id: editForm.id,
      user_name: user?.name,
      amount_paid: Number(editForm.amount),
      payment_method: editForm.method,
      notes: editForm.notes,
      payment_date: editForm.date,
    });
    setSaving(false);
    
    if (result.success) {
      toast({ title: 'Payment updated', status: 'success' });
      onClose();
      load();
    } else {
      toast({ title: result.error || 'Update failed', status: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const result = await window.api.deletePayment({
      id: deleting.id,
      user_name: user?.name
    });
    if (result.success) {
      toast({ title: 'Payment deleted', status: 'info' });
      onDelClose();
      load();
    } else {
      toast({ title: result.error || 'Delete failed', status: 'error' });
    }
  };

  const clearFilters = () => { setSearch(''); setMethod(''); setDateFrom(''); setDateTo(''); };
  const totalCollected = payments.reduce((s, p) => s + p.amount_paid, 0);

  return (
    <Box>
      <PageHeader 
        title="Payments" 
        subtitle="Manage financial transactions and audit history" 
      />

      <Grid templateColumns="repeat(3, 1fr)" gap={4} mb={5}>
        <StatCard label="Total Transactions" value={payments.length} icon={MdPayment} color="blue" />
        <StatCard label="Volume Collected" value={fmt(totalCollected)} icon={MdPayment} color="green" />
        <StatCard label="Audit Status" value="Healthy" icon={MdHistory} color="purple" />
      </Grid>

      <Card mb={5}>
        <Flex wrap="wrap" gap={3} align="flex-end">
          <SearchBar value={search} onChange={setSearch} placeholder="Ref, customer, account..." w="260px" />
          <FilterSelect value={method} onChange={setMethod} placeholder="All Methods" options={PAYMENT_METHODS} />
          <Box>
            <Text fontSize="xs" color="gray.500" mb={1}>From</Text>
            <Input type="date" size="sm" value={dateFrom} onChange={e => setDateFrom(e.target.value)} borderRadius="8px" bg="white" />
          </Box>
          <Box>
            <Text fontSize="xs" color="gray.500" mb={1}>To</Text>
            <Input type="date" size="sm" value={dateTo} onChange={e => setDateTo(e.target.value)} borderRadius="8px" bg="white" />
          </Box>
          {(search || method || dateFrom || dateTo) && (
            <Button size="sm" variant="ghost" onClick={clearFilters}>Clear</Button>
          )}
        </Flex>
      </Card>

      <Card p={0}>
        {loading ? <LoadingState /> : payments.length === 0 ? (
          <EmptyState icon={MdPayment} title="No payments found" message="Transactions will appear here once recorded." />
        ) : (
          <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead>
                <Tr>
                  <Th>Ref</Th>
                  <Th>Date</Th>
                  <Th>Customer</Th>
                  <Th>Delivery</Th>
                  <Th>Method</Th>
                  <Th>Amount</Th>
                  <Th>Received By</Th>
                  <Th textAlign="right">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {payments.map(p => (
                  <Tr key={p.id} _hover={{ bg: 'blue.50' }}>
                    <Td fontWeight="700" color="blue.600" fontFamily="mono" fontSize="xs">{p.payment_ref}</Td>
                    <Td fontSize="xs" whiteSpace="nowrap">{p.payment_date}</Td>
                    <Td>
                      <Text fontSize="sm" fontWeight="600" color="gray.800">{p.full_name}</Text>
                      <Text fontSize="10px" color="gray.500" fontFamily="mono">{p.account_number}</Text>
                    </Td>
                    <Td fontSize="xs" color="blue.500" fontWeight="600" cursor="pointer" onClick={() => p.delivery_id && navigate(`/deliveries/${p.delivery_id}`)}>
                      {p.delivery_number || '—'}
                    </Td>
                    <Td fontSize="xs"><Badge size="xs" colorScheme="gray">{p.payment_method}</Badge></Td>
                    <Td fontSize="sm" fontWeight="800" color="green.600">{fmt(p.amount_paid)}</Td>
                    <Td fontSize="xs" color="gray.600">{p.received_by}</Td>
                    <Td textAlign="right">
                      <HStack spacing={1} justify="flex-end">
                        <IconButton size="xs" variant="ghost" icon={<MdEdit />} colorScheme="blue" onClick={() => openEdit(p)} />
                        <IconButton size="xs" variant="ghost" icon={<MdDelete />} colorScheme="red" onClick={() => { setDeleting(p); onDelOpen(); }} />
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Card>

      {/* Edit Payment Modal */}
      <Modal isOpen={isOpen} onClose={onClose} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px">
          <ModalHeader fontSize="md">Edit Payment Transaction</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel fontSize="sm">Amount ({settings.currency})</FormLabel>
                <Input type="number" value={editForm.amount} onChange={e => setEditForm(f => ({ ...f, amount: e.target.value }))} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm">Payment Date</FormLabel>
                <Input type="date" value={editForm.date} onChange={e => setEditForm(f => ({ ...f, date: e.target.value }))} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm">Payment Method</FormLabel>
                <Select value={editForm.method} onChange={e => setEditForm(f => ({ ...f, method: e.target.value }))}>
                  {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm">Notes</FormLabel>
                <Textarea fontSize="sm" value={editForm.notes} onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} rows={3} placeholder="Reason for edit..." />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button size="sm" variant="ghost" mr={3} onClick={onClose}>Cancel</Button>
            <Button size="sm" colorScheme="blue" onClick={handleUpdate} isLoading={saving}>Save Changes</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog 
        isOpen={isDelOpen} 
        onClose={onDelClose} 
        onConfirm={handleDelete} 
        title="Delete Payment Record" 
        message={
          <VStack align="stretch" spacing={2}>
            <Text fontSize="sm">Are you sure you want to delete payment <strong>{deleting?.payment_ref}</strong>?</Text>
            <Box p={2} bg="red.50" borderRadius="8px" borderLeft="4px solid" borderColor="red.400">
              <Text fontSize="xs" color="red.700">Warning: This will reverse the transaction and increase the customer's outstanding balance by {fmt(deleting?.amount_paid || 0)}.</Text>
            </Box>
          </VStack>
        }
      />
    </Box>
  );
}