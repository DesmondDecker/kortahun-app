import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Flex, HStack, Grid, GridItem, Text, Icon, Button,
  Table, Thead, Tbody, Tr, Th, Td,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Input, Select, Textarea,
  useDisclosure, useToast,
} from '@chakra-ui/react';
import { MdAdd, MdEdit, MdDelete, MdPerson, MdDirectionsCar } from 'react-icons/md';
import { PageHeader, StatusBadge, SearchBar, FilterSelect, ConfirmDialog, EmptyState, LoadingState, Card, StatCard } from '../Layout/SharedComponents';

const EMPTY_FORM = { full_name: '', phone: '', license_number: '', assigned_vehicle_id: '', status: 'Available', notes: '' };
const DRIVER_STATUS = ['Available', 'On Delivery', 'Off Duty'];

function DriverForm({ form, setForm, errors, onSubmit, onClose, loading, isEdit, vehicles }) {
  const hc = (f, v) => setForm(p => ({ ...p, [f]: v }));
  return (
    <>
      <ModalHeader>{isEdit ? 'Edit Driver' : 'Add Driver'}</ModalHeader>
      <ModalCloseButton />
      <ModalBody>
        <Grid templateColumns="repeat(2, 1fr)" gap={4}>
          <GridItem colSpan={2}>
            <FormControl isRequired isInvalid={!!errors.full_name}>
              <FormLabel fontSize="sm">Full Name</FormLabel>
              <Input value={form.full_name} onChange={e => hc('full_name', e.target.value)} placeholder="Driver full name" />
            </FormControl>
          </GridItem>
          <FormControl>
            <FormLabel fontSize="sm">Phone Number</FormLabel>
            <Input value={form.phone} onChange={e => hc('phone', e.target.value)} placeholder="+232 76 000 000" />
          </FormControl>
          <FormControl isInvalid={!!errors.license_number}>
            <FormLabel fontSize="sm">License Number</FormLabel>
            <Input value={form.license_number} onChange={e => hc('license_number', e.target.value)} placeholder="e.g. DL-2024-001" />
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Assigned Vehicle</FormLabel>
            <Select value={form.assigned_vehicle_id || ''} onChange={e => hc('assigned_vehicle_id', e.target.value || null)}>
              <option value="">— No Vehicle —</option>
              {vehicles.map(v => <option key={v.id} value={v.id}>{v.vehicle_number} — {v.vehicle_type}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Status</FormLabel>
            <Select value={form.status} onChange={e => hc('status', e.target.value)}>
              {DRIVER_STATUS.map(s => <option key={s}>{s}</option>)}
            </Select>
          </FormControl>
          <GridItem colSpan={2}>
            <FormControl>
              <FormLabel fontSize="sm">Notes</FormLabel>
              <Textarea value={form.notes} onChange={e => hc('notes', e.target.value)} rows={2} placeholder="Optional notes..." />
            </FormControl>
          </GridItem>
        </Grid>
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" mr={3} onClick={onClose} size="sm">Cancel</Button>
        <Button colorScheme="blue" onClick={onSubmit} isLoading={loading} size="sm">{isEdit ? 'Save Changes' : 'Add Driver'}</Button>
      </ModalFooter>
    </>
  );
}

export default function DriversPage() {
  const [drivers,  setDrivers]  = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [form,     setForm]     = useState(EMPTY_FORM);
  const [errors,   setErrors]   = useState({});
  const [editing,  setEditing]  = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [saving,   setSaving]   = useState(false);
  const [search,   setSearch]   = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDelOpen, onOpen: onDelOpen, onClose: onDelClose } = useDisclosure();
  const toast = useToast();

  const load = useCallback(async () => {
    if (!window.api) return;
    setLoading(true);
    const [d, v] = await Promise.all([
      window.api.getDrivers({ search, status: filterStatus }),
      window.api.getVehicles({}),
    ]);
    setDrivers(d || []);
    setVehicles(v || []);
    setLoading(false);
  }, [search, filterStatus]);

  useEffect(() => { load(); }, [load]);

  const validate = () => {
    const e = {};
    if (!form.full_name?.trim()) e.full_name = 'Name required';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const openAdd  = () => { setEditing(null); setForm(EMPTY_FORM); setErrors({}); onOpen(); };
  const openEdit = (d, ev) => { ev.stopPropagation(); setEditing(d); setForm({ ...d, assigned_vehicle_id: d.assigned_vehicle_id || '' }); setErrors({}); onOpen(); };
  const openDel  = (d, ev) => { ev.stopPropagation(); setDeleting(d); onDelOpen(); };

  const handleSave = async () => {
    if (!validate()) return;
    if (!window.api) return;
    setSaving(true);
    const result = editing
      ? await window.api.updateDriver({ id: editing.id, ...form })
      : await window.api.createDriver(form);
    setSaving(false);
    if (result.success) { toast({ title: editing ? 'Driver updated' : 'Driver added', status: 'success', duration: 3000 }); onClose(); load(); }
    else toast({ title: result.error || 'Failed', status: 'error', duration: 3000 });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    if (!window.api) return;
    const result = await window.api.deleteDriver(deleting.id);
    if (result?.success) {
      toast({ title: 'Driver deleted', status: 'info', duration: 2000 });
      setDeleting(null);
      onDelClose();
      load();
    } else {
      toast({ title: result?.error || 'Failed to delete driver', status: 'error', duration: 3000 });
    }
  };

  const available   = drivers.filter(d => d.status === 'Available').length;
  const onDelivery  = drivers.filter(d => d.status === 'On Delivery').length;
  const offDuty     = drivers.filter(d => d.status === 'Off Duty').length;

  return (
    <Box>
      <PageHeader title="Drivers" subtitle={`${drivers.length} drivers registered`} action={openAdd} actionLabel="Add Driver" actionIcon={MdAdd} />

      <Grid templateColumns="repeat(3, 1fr)" gap={4} mb={5}>
        <StatCard label="Available" value={available} icon={MdPerson} color="green" />
        <StatCard label="On Delivery" value={onDelivery} icon={MdDirectionsCar} color="blue" />
        <StatCard label="Off Duty" value={offDuty} icon={MdPerson} color="gray" />
      </Grid>

      <Card mb={5}>
        <HStack spacing={3}>
          <SearchBar value={search} onChange={setSearch} placeholder="Search name, phone, license..." w="260px" />
          <FilterSelect value={filterStatus} onChange={setFilterStatus} placeholder="All Statuses" options={DRIVER_STATUS} />
          {(search || filterStatus) && <Button size="sm" variant="ghost" onClick={() => { setSearch(''); setFilterStatus(''); }}>Clear</Button>}
        </HStack>
      </Card>

      <Card p={0}>
        {loading ? <LoadingState /> : drivers.length === 0 ? (
          <EmptyState icon={MdPerson} title="No drivers found" message="Add your first driver." action={openAdd} actionLabel="Add Driver" />
        ) : (
          <Box overflowX="auto">
            <Table variant="simple">
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th>Phone</Th>
                  <Th>License Number</Th>
                  <Th>Assigned Vehicle</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {drivers.map(d => (
                  <Tr key={d.id} _hover={{ bg: 'blue.50' }}>
                    <Td>
                      <HStack>
                        <Flex w={8} h={8} borderRadius="full" bg="blue.100" align="center" justify="center">
                          <Icon as={MdPerson} color="blue.600" boxSize={4} />
                        </Flex>
                        <Text fontWeight="600" fontSize="sm">{d.full_name}</Text>
                      </HStack>
                    </Td>
                    <Td fontSize="sm" color="gray.600">{d.phone || '—'}</Td>
                    <Td fontSize="sm" fontFamily="mono" color="gray.700">{d.license_number || '—'}</Td>
                    <Td fontSize="sm" color="gray.600">{d.vehicle_number || <Text color="gray.300">—</Text>}</Td>
                    <Td><StatusBadge status={d.status} /></Td>
                    <Td>
                      <HStack spacing={1}>
                        <Button size="xs" variant="ghost" colorScheme="orange" onClick={e => openEdit(d, e)}><Icon as={MdEdit} /></Button>
                        <Button size="xs" variant="ghost" colorScheme="red" onClick={e => openDel(d, e)}><Icon as={MdDelete} /></Button>
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Card>

      <Modal isOpen={isOpen} onClose={onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" mx={4}>
          <DriverForm form={form} setForm={setForm} errors={errors} onSubmit={handleSave} onClose={onClose} loading={saving} isEdit={!!editing} vehicles={vehicles} />
        </ModalContent>
      </Modal>

      <ConfirmDialog isOpen={isDelOpen} onClose={onDelClose} onConfirm={handleDelete} title="Delete Driver" message={`Delete driver ${deleting?.full_name}?`} />
    </Box>
  );
}
