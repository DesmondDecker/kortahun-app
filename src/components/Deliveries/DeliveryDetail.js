import React, { useEffect, useState } from 'react';
import {
  Box, Flex, HStack, VStack, Grid, GridItem, Text, Icon, Button, Badge, Divider, IconButton,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Input, Select, Textarea, Table, Thead, Tbody, Tr, Th, Td, FormErrorMessage,
  useDisclosure, useToast, Tooltip, Alert, AlertIcon,
} from '@chakra-ui/react';
import {
  MdArrowBack, MdFolder, MdDescription, MdPictureAsPdf, MdTableChart,
  MdPayment, MdRefresh, MdLocalShipping, MdDirectionsCar, MdPerson, MdEdit, MdDelete,
  MdCalendarToday, MdLocationOn, MdHistory,
} from 'react-icons/md'; // Import MdInfoOutline
import { useNavigate, useParams } from 'react-router-dom';
import { StatusBadge, Card, LoadingState } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { SectionTitle } from '../Layout/SharedComponents';

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Mobile Money'];
const STATUS_COLOR    = { Paid: 'green', Partial: 'orange', Unpaid: 'red' };
const SERVICE_TYPES    = ['Water Supply', 'Sewage Disposal'];

export default function DeliveryDetail() {
  const { id }     = useParams();
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [regen,   setRegen]   = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Cash', notes: '', received_by: '', id: null });
  const [payLoading, setPayLoading] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);

  // Edit Delivery State
  const [editForm, setEditForm] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [editSaving, setEditSaving] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);

  const navigate  = useNavigate();
  const toast     = useToast();
  const { fmt, settings } = useSettings();   // ← destructure both here, once
  const { user }  = useAuth();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();

  const openEditPayment = (p) => {
    setPayForm({ id: p.id, amount: p.amount_paid, method: p.payment_method, notes: p.notes, received_by: p.received_by });
    onOpen();
  };

  const load = async () => {
    setLoading(true);
    const d = await window.api.getDeliveryById(Number(id));
    setData(d);
    // Load data for edit form
    const [c, v, dr] = await Promise.all([
      window.api.getCustomers({ status: 'Active' }),
      window.api.getVehicles({ status: 'Active' }),
      window.api.getDrivers({}),
    ]);
    setCustomers(c || []);
    setVehicles(v || []);
    setDrivers(dr || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);   // eslint-disable-line

  const regenerate = async () => {
    setRegen(true);
    const res = await window.api.regenerateFiles(Number(id));
    setRegen(false);
    if (res.success) {
      toast({ title: 'Files regenerated successfully', status: 'success', duration: 2500 });
      load();
    } else {
      toast({ title: res.error || 'Regeneration failed', status: 'error', duration: 3000 });
    }
  };

  const handlePayment = async () => {
    const amt = Number(payForm.amount);
    if (!amt || amt <= 0) {
      toast({ title: 'Enter a valid amount', status: 'warning', duration: 2000 });
      return;
    }
    setPayLoading(true);

    let result;
    if (payForm.id) {
      result = await window.api.updatePayment({
        id: payForm.id,
        user_name: user?.name,
        amount_paid: amt,
        payment_method: payForm.method,
        notes: payForm.notes,
        payment_date: new Date().toISOString().split('T')[0],
      });
    } else {
      result = await window.api.createPayment({
        customer_id:    data.customer_id,
        delivery_id:    data.id,
        amount_paid:    amt,
        payment_method: payForm.method,
        received_by:    payForm.received_by || user?.name || '',
        notes:          payForm.notes,
        payment_date:   new Date().toISOString().split('T')[0],
      });
    }

    setPayLoading(false);
    if (result.success) {
      toast({ title: payForm.id ? 'Payment updated' : 'Payment recorded', status: 'success', duration: 2500 });
      onClose();
      setPayForm({ amount: '', method: 'Cash', notes: '', received_by: '', id: null });
      load();
    } else {
      toast({ title: result.error || 'Failed to record payment', status: 'error', duration: 3000 });
    }
  };

  const deletePayment = async (pId) => {
    const res = await window.api.deletePayment({ id: pId, user_name: user?.name });
    if (res.success) {
      toast({ title: 'Payment record deleted', status: 'info' });
      load();
    }
    setConfirmDel(null);
  };

  const openEditDelivery = () => {
    setEditForm({
      customer_id: String(data.customer_id),
      vehicle_id: data.vehicle_id ? String(data.vehicle_id) : '',
      driver_id: data.driver_id ? String(data.driver_id) : '',
      service_type: data.service_type,
      quantity_litres: String(data.quantity_litres),
      number_of_trips: String(data.number_of_trips),
      unit_price: String(data.unit_price),
      cash_received: String(data.cash_received),
      delivery_location: data.delivery_location || '',
      notes: data.notes || '',
      delivery_date: data.delivery_date,
    });
    setEditErrors({});
    onEditOpen();
  };

  const handleEditChange = (field, val) => setEditForm(p => ({ ...p, [field]: val }));

  const validateEditForm = () => {
    const e = {};
    if (!editForm.customer_id) e.customer_id = 'Customer is required';
    if (!editForm.quantity_litres || parseFloat(editForm.quantity_litres) <= 0) e.quantity_litres = 'Enter valid quantity';
    if (!editForm.unit_price || parseFloat(editForm.unit_price) <= 0) e.unit_price = 'Enter valid unit price';
    if (!editForm.delivery_date) e.delivery_date = 'Date is required';
    setEditErrors(e);
    return !Object.keys(e).length;
  };

  const handleEditSubmit = async () => {
    if (!validateEditForm()) return;
    setEditSaving(true);
    try {
      const res = await window.api.updateDelivery({
        id: Number(id),
        user_name: user?.name,
        customer_id: Number(editForm.customer_id),
        vehicle_id: editForm.vehicle_id ? Number(editForm.vehicle_id) : null,
        driver_id: editForm.driver_id ? Number(editForm.driver_id) : null,
        service_type: editForm.service_type,
        quantity_litres: parseFloat(editForm.quantity_litres),
        number_of_trips: parseInt(editForm.number_of_trips),
        unit_price: parseFloat(editForm.unit_price),
        cash_received: parseFloat(editForm.cash_received),
        delivery_location: editForm.delivery_location,
        notes: editForm.notes,
        delivery_date: editForm.delivery_date,
      });
      if (res.success) {
        toast({ title: 'Delivery updated successfully', status: 'success', duration: 2500 });
        onEditClose();
        load();
      } else {
        toast({ title: res.error || 'Failed to update delivery', status: 'error', duration: 3000 });
      }
    } catch (err) { toast({ title: 'Error', description: err.message, status: 'error', duration: 4000 }); }
    setEditSaving(false);
  };

  // Computed values for display in edit modal
  const editTotal = editForm ? Math.round((parseFloat(editForm.unit_price || 0) * parseInt(editForm.number_of_trips || 1)) * 100) / 100 : 0;
  const editOutstanding = editForm ? Math.max(0, editTotal - parseFloat(editForm.cash_received || 0)) : 0;

  if (loading) return <LoadingState />;
  if (!data)   return <Box p={8}><Text color="red.500">Delivery not found.</Text></Box>;

  const statusColor = STATUS_COLOR[data.payment_status] || 'gray';

  return (
    <Box>
      {/* Topbar */}
      <HStack mb={5} justify="space-between">
        <Button variant="ghost" size="sm" leftIcon={<Icon as={MdArrowBack} />} onClick={() => navigate('/deliveries')}>
          Back to Deliveries
        </Button>
        <HStack>
          <Button size="sm" variant="outline" leftIcon={<Icon as={MdRefresh} />} isLoading={regen} onClick={regenerate}>
            Regenerate Files
          </Button>
          <Button size="sm" colorScheme="blue" leftIcon={<Icon as={MdEdit} />} onClick={openEditDelivery}>
            Edit Delivery
          </Button>
          {data.outstanding_balance > 0 && (
            <Button size="sm" colorScheme="green" leftIcon={<Icon as={MdPayment} />} onClick={onOpen}>
              Record Payment
            </Button>
          )}
        </HStack>
      </HStack>

      {/* Header banner */}
      <Box
        bg={`${statusColor}.600`}
        borderRadius="16px" p={5} mb={5}
        position="relative" overflow="hidden"
      >
        <Box position="absolute" top="-20px" right="-20px" w="120px" h="120px" borderRadius="full" bg="rgba(255,255,255,0.08)" />
        <Flex justify="space-between" align="center">
          <HStack spacing={4}>
            <Flex w={12} h={12} borderRadius="14px" bg="rgba(255,255,255,0.2)" align="center" justify="center">
              <Icon as={MdLocalShipping} color="white" boxSize={6} />
            </Flex>
            <Box>
              <Text color="rgba(255,255,255,0.7)" fontSize="xs" fontWeight="600">Delivery Number</Text>
              <Text color="white" fontSize="2xl" fontWeight="800" fontFamily="mono">{data.delivery_number}</Text>
            </Box>
          </HStack>
          <VStack align="flex-end" spacing={1}>
            <Badge bg="rgba(255,255,255,0.2)" color="white" px={3} py={1} borderRadius="8px" fontSize="sm" fontWeight="700">
              {data.payment_status}
            </Badge>
            <Text color="rgba(255,255,255,0.7)" fontSize="xs">{data.delivery_date}</Text>
          </VStack>
        </Flex>
      </Box>

      {/* Customer + Logistics */}
      <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={5} mb={5}>
        <Card>
          <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" mb={3}>
            Customer
          </Text>
          <VStack align="stretch" spacing={2}>
            <DetailRow label="Name"              value={data.full_name}         bold />
            <DetailRow label="Account Number"    value={data.account_number}    mono />
            <DetailRow label="Phone"             value={data.customer_phone || '—'} />
            <DetailRow label="Address"           value={data.customer_address || '—'} />
            <DetailRow label="Delivery Location" value={data.delivery_location || '—'} />
          </VStack>
        </Card>

        <Card>
          <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" mb={3}>
            Logistics
          </Text>
          <VStack align="stretch" spacing={2}>
            <DetailRow label="Vehicle"     value={data.vehicle_number || '—'} />
            <DetailRow label="Driver"      value={data.driver_name || '—'} />
            <DetailRow label="Driver Phone" value={data.driver_phone || '—'} />
            <DetailRow label="Number of Trips" value={data.number_of_trips || 1} />
            <DetailRow label="Date"        value={data.delivery_date} />
            <DetailRow label="Notes"       value={data.notes || '—'} />
          </VStack>
        </Card>
      </Grid>

      {/* Financial summary */}
      <Card mb={5}>
        <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" mb={4}>
          Financial Summary
        </Text>
        <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={5}>
          <Grid templateColumns="repeat(2,1fr)" gap={3}>
            <FinRow label="Service Type"  value={data.service_type} />
            <FinRow label="Quantity"      value={`${(data.quantity_litres || 0).toLocaleString()} L`} />
            <FinRow label="Price per Trip" value={fmt(data.unit_price)} />
            <FinRow label="Calculation"   value={`${fmt(data.unit_price)} × ${data.number_of_trips || 1} trip(s)`} />
            <FinRow label="Trips"         value={data.number_of_trips || 1} />
            <FinRow label="Total Amount"  value={fmt(data.total_amount)} highlight />
            <FinRow label="Cash Received" value={fmt(data.cash_received)} color="green" />
            <FinRow label="Outstanding"   value={fmt(data.outstanding_balance)} color={data.outstanding_balance > 0 ? 'red' : 'green'} />
          </Grid>
          <Flex
            align="center" justify="center" flexDirection="column"
            bg={`${statusColor}.50`} borderRadius="12px" p={6}
          >
            <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>Payment Status</Text>
            <Text fontSize="4xl" fontWeight="900" color={`${statusColor}.500`}>
              {data.payment_status}
            </Text>
            {data.outstanding_balance > 0 && (
              <Button mt={3} size="sm" colorScheme="green" leftIcon={<Icon as={MdPayment} />} onClick={onOpen}>
                Record Payment
              </Button>
            )}
          </Flex>
        </Grid>
      </Card>

      {/* Payment History */}
      <Card mb={5}>
        <HStack mb={4} justify="space-between">
          <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide">
            Payment History & Financial Audit
          </Text>
          <Icon as={MdHistory} color="gray.400" />
        </HStack>
        <Box overflowX="auto">
          <Table size="sm">
            <Thead>
              <Tr>
                <Tr>Date</Tr>
                <Th>Ref</Th>
                <Th>Method</Th>
                <Th>Amount</Th>
                <Th>Received By</Th>
                <Th textAlign="right">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {data.payments?.length === 0 ? (
                <Tr><Td colSpan={6} textAlign="center" py={4} color="gray.400">No payments found for this delivery.</Td></Tr>
              ) : data.payments?.map(p => (
                <Tr key={p.id}>
                  <Td fontSize="xs">{p.payment_date}</Td>
                  <Td fontSize="xs" fontWeight="700" fontFamily="mono">{p.payment_ref}</Td>
                  <Td fontSize="xs">{p.payment_method}</Td>
                  <Td fontSize="xs" fontWeight="700" color="green.600">{fmt(p.amount_paid)}</Td>
                  <Td fontSize="xs">{p.received_by}</Td>
                  <Td textAlign="right">
                    <HStack spacing={1} justify="flex-end">
                      <IconButton size="xs" icon={<MdEdit />} aria-label="Edit" variant="ghost" colorScheme="blue" onClick={() => openEditPayment(p)} />
                      <IconButton size="xs" icon={<MdDelete />} aria-label="Delete" variant="ghost" colorScheme="red" onClick={() => setConfirmDel(p.id)} />
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      </Card>

      {/* Export files */}
      <Card>
        <Text fontWeight="700" fontSize="xs" color="gray.500" textTransform="uppercase" letterSpacing="wide" mb={4}>
          Export Files
        </Text>
        <Grid templateColumns="repeat(2,1fr)" gap={3}>
          <ExportCard
            icon={MdDescription} label="Delivery Note" sub=".docx Word document" color="blue"
            onOpen={() => data.export_folder && window.api.openFolder(data.export_folder + '/DeliveryNotes')}
          />
          <ExportCard
            icon={MdPictureAsPdf} label="Invoice / Bill" sub=".pdf document" color="red"
            onOpen={() => data.export_folder && window.api.openFolder(data.export_folder + '/Bills')}
          />
          <ExportCard
            icon={MdTableChart} label="CSV Export" sub="Spreadsheet data" color="green"
            onOpen={() => data.export_folder && window.api.openFolder(data.export_folder + '/CSV')}
          />
          <ExportCard
            icon={MdFolder} label="All Files" sub="Open export folder" color="purple"
            onOpen={() => data.export_folder && window.api.openFolder(data.export_folder)}
          />
        </Grid>
        {data.export_folder && (
          <Box mt={3} p={2} bg="gray.50" borderRadius="8px">
            <Text fontSize="xs" color="gray.400" fontFamily="mono" noOfLines={1}>{data.export_folder}</Text>
          </Box>
        )}
      </Card>

      {/* Record Payment Modal */}
      <Modal isOpen={isOpen} onClose={onClose} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" mx={4}>
          <ModalHeader>{payForm.id ? 'Edit Payment Record' : 'Record Payment'}</ModalHeader>
          <ModalCloseButton onClick={() => setPayForm({ amount: '', method: 'Cash', notes: '', received_by: '', id: null })} />
          <ModalBody>
            <VStack spacing={4}>
              <Box w="full" bg="orange.50" p={3} borderRadius="10px">
                <Text fontSize="xs" color="orange.600" fontWeight="600">Outstanding Balance</Text>
                <Text fontSize="xl" fontWeight="800" color="orange.600">{fmt(data.outstanding_balance)}</Text>
              </Box>

              <FormControl isRequired>
                <FormLabel fontSize="sm">Amount Paid ({settings.currency || 'SLE'})</FormLabel>
                <Input
                  type="number"
                  value={payForm.amount}
                  onChange={e => setPayForm(p => ({ ...p, amount: e.target.value }))}
                  min={1}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Payment Method</FormLabel>
                <Select value={payForm.method} onChange={e => setPayForm(p => ({ ...p, method: e.target.value }))}>
                  {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Received By</FormLabel>
                <Input
                  value={payForm.received_by || user?.name || ''}
                  onChange={e => setPayForm(p => ({ ...p, received_by: e.target.value }))}
                  placeholder="Staff name"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Notes</FormLabel>
                <Textarea
                  value={payForm.notes}
                  onChange={e => setPayForm(p => ({ ...p, notes: e.target.value }))}
                  rows={2}
                  placeholder="Optional notes..."
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" mr={3} onClick={() => { onClose(); setPayForm({ amount: '', method: 'Cash', notes: '', received_by: '', id: null }); }} size="sm">Cancel</Button>
            <Button colorScheme="green" onClick={handlePayment} isLoading={payLoading} size="sm">
              {payForm.id ? 'Save Changes' : 'Record Payment'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Edit Delivery Modal */}
      <Modal isOpen={isEditOpen} onClose={onEditClose} size="3xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" mx={4}>
          <ModalHeader>Edit Delivery: {data.delivery_number}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {editForm && (
              <VStack spacing={5} align="stretch">
                {/* Customer & date */}
                <Card p={4}>
                  <SectionTitle>Customer & Date</SectionTitle>
                  <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                    <GridItem colSpan={2}>
                      <FormControl isRequired isInvalid={!!editErrors.customer_id}>
                        <FormLabel fontSize="sm">Customer</FormLabel>
                        <Select value={editForm.customer_id} onChange={e => handleEditChange('customer_id', e.target.value)} placeholder="— Select Customer —">
                          {customers.map(c => (
                            <option key={c.id} value={c.id}>{c.full_name} — {c.account_number}</option>
                          ))}
                        </Select>
                        <FormErrorMessage>{editErrors.customer_id}</FormErrorMessage>
                      </FormControl>
                    </GridItem>

                    <FormControl isRequired isInvalid={!!editErrors.delivery_date}>
                      <FormLabel fontSize="sm">Delivery Date</FormLabel>
                      <Input type="date" value={editForm.delivery_date} onChange={e => handleEditChange('delivery_date', e.target.value)} />
                      <FormErrorMessage>{editErrors.delivery_date}</FormErrorMessage>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Delivery Location</FormLabel>
                      <Input value={editForm.delivery_location} onChange={e => handleEditChange('delivery_location', e.target.value)} placeholder="Delivery address" />
                    </FormControl>
                  </Grid>
                </Card>

                {/* Vehicle & driver */}
                <Card p={4}>
                  <SectionTitle>Vehicle & Driver</SectionTitle>
                  <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                    <FormControl>
                      <FormLabel fontSize="sm">Vehicle</FormLabel>
                      <Select value={editForm.vehicle_id} onChange={e => handleEditChange('vehicle_id', e.target.value)} placeholder="— Select Vehicle —">
                        {vehicles.map(v => (
                          <option key={v.id} value={v.id}>{v.vehicle_number} ({v.vehicle_type} — {v.capacity_litres?.toLocaleString()}L)</option>
                        ))}
                      </Select>
                    </FormControl>
                    <FormControl>
                      <FormLabel fontSize="sm">Driver</FormLabel>
                      <Select value={editForm.driver_id} onChange={e => handleEditChange('driver_id', e.target.value)} placeholder="— Select Driver —">
                        {drivers.map(d => (
                          <option key={d.id} value={d.id}>{d.full_name} — {d.status}</option>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                </Card>

                {/* Service details */}
                <Card p={4}>
                  <SectionTitle>Service Details</SectionTitle>
                  <Grid templateColumns="repeat(3, 1fr)" gap={4}>
                    <GridItem colSpan={3}>
                      <FormControl>
                        <FormLabel fontSize="sm">Service Type</FormLabel>
                        <HStack spacing={3}>
                          {SERVICE_TYPES.map(st => (
                            <Button
                              key={st}
                              size="sm" flex={1}
                              variant={editForm.service_type === st ? 'solid' : 'outline'}
                              colorScheme={editForm.service_type === st ? 'blue' : 'gray'}
                              onClick={() => handleEditChange('service_type', st)}
                            >
                              {st === 'Water Supply' ? '💧' : '🔵'} {st}
                            </Button>
                          ))}
                        </HStack>
                      </FormControl>
                    </GridItem>

                    <FormControl isRequired isInvalid={!!editErrors.quantity_litres}>
                      <FormLabel fontSize="sm">Quantity (Litres)</FormLabel>
                      <Input type="number" value={editForm.quantity_litres} onChange={e => handleEditChange('quantity_litres', e.target.value)} placeholder="e.g. 5000" min={0} />
                      <FormErrorMessage>{editErrors.quantity_litres}</FormErrorMessage>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">No. of Trips</FormLabel>
                      <Input type="number" value={editForm.number_of_trips} onChange={e => handleEditChange('number_of_trips', e.target.value)} min={1} />
                    </FormControl>

                    <FormControl isRequired isInvalid={!!editErrors.unit_price}>
                      <FormLabel fontSize="sm">Unit Price ({settings.currency})</FormLabel>
                      <Input type="number" step="0.01" value={editForm.unit_price} onChange={e => handleEditChange('unit_price', e.target.value)} placeholder="0.00" min={0} />
                      <FormErrorMessage>{editErrors.unit_price}</FormErrorMessage>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Cash Received ({settings.currency})</FormLabel>
                      <Input type="number" step="0.01" value={editForm.cash_received} onChange={e => handleEditChange('cash_received', e.target.value)} min={0} />
                    </FormControl>

                    <GridItem colSpan={3}>
                      <Alert status="info" borderRadius="md" fontSize="sm" py={2}>
                        <AlertIcon />
                        <VStack align="flex-start" spacing={0}>
                          <Text>Calculated Total: <Text as="span" fontWeight="bold">{fmt(editTotal)}</Text></Text>
                          <Text>Remaining Outstanding: <Text as="span" fontWeight="bold">{fmt(editOutstanding)}</Text></Text>
                        </VStack>
                      </Alert>
                    </GridItem>




                  </Grid>
                </Card>

                {/* Notes */}
                <Card p={4}>
                  <SectionTitle>Notes</SectionTitle>
                  <Textarea value={editForm.notes} onChange={e => handleEditChange('notes', e.target.value)} placeholder="Optional delivery notes..." rows={3} />
                </Card>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" mr={3} onClick={onEditClose} size="sm">Cancel</Button>
            <Button colorScheme="blue" onClick={handleEditSubmit} isLoading={editSaving} size="sm">
              Save Changes
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={!!confirmDel} onClose={() => setConfirmDel(null)} isCentered size="sm">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader fontSize="md">Confirm Deletion</ModalHeader>
          <ModalBody>
            <Text fontSize="sm">Are you sure you want to delete this payment record? This will increase the customer's outstanding balance and will be logged for auditing.</Text>
          </ModalBody>
          <ModalFooter>
            <Button size="sm" variant="ghost" mr={2} onClick={() => setConfirmDel(null)}>Cancel</Button>
            <Button size="sm" colorScheme="red" onClick={() => deletePayment(confirmDel)}>Delete Record</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────
function DetailRow({ label, value, bold, mono }) {
  return (
    <Flex justify="space-between" align="flex-start">
      <Text fontSize="xs" color="gray.400" fontWeight="600" minW="130px">{label}</Text>
      <Text
        fontSize="sm" fontWeight={bold ? '700' : '500'} color="gray.700"
        textAlign="right" fontFamily={mono ? 'mono' : 'body'}
        maxW="200px" wordBreak="break-all"
      >
        {value}
      </Text>
    </Flex>
  );
}

function FinRow({ label, value, highlight, color }) {
  return (
    <Box bg={highlight ? 'blue.50' : 'gray.50'} borderRadius="10px" p={3}>
      <Text fontSize="xs" color="gray.400" fontWeight="600">{label}</Text>
      <Text
        fontSize="sm" fontWeight="700" mt={0.5}
        color={
          color === 'green' ? 'green.600' :
          color === 'red'   ? 'red.500' :
          highlight         ? 'blue.700' : 'gray.800'
        }
      >
        {value}
      </Text>
    </Box>
  );
}

function ExportCard({ icon, label, sub, color, onOpen }) {
  return (
    <HStack
      p={3} bg={`${color}.50`} borderRadius="10px" spacing={3}
      cursor="pointer" onClick={onOpen}
      _hover={{ bg: `${color}.100`, transform: 'translateY(-1px)' }}
      transition="all 0.15s"
      border="1px solid" borderColor={`${color}.100`}
    >
      <Flex w={9} h={9} borderRadius="10px" bg={`${color}.100`} align="center" justify="center">
        <Icon as={icon} color={`${color}.600`} boxSize={5} />
      </Flex>
      <Box>
        <Text fontSize="sm" fontWeight="600" color={`${color}.700`}>{label}</Text>
        <Text fontSize="xs" color={`${color}.500`}>{sub}</Text>
      </Box>
    </HStack>
  );
}
