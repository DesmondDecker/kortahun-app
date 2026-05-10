import React, { useState, useEffect } from 'react';
import {
  Box, Flex, HStack, VStack, Grid, GridItem, Text, Icon, Button, Badge, Divider,
  FormControl, FormLabel, Input, Select, Tabs, TabList, Tab, TabPanels, TabPanel,
  Table, Thead, Tbody, Tr, Th, Td,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  useDisclosure, useToast, Alert, AlertIcon,
} from '@chakra-ui/react';
import {
  MdBusiness, MdPeople, MdSecurity, MdFolder, MdSave, MdAdd,
  MdEdit, MdDelete, MdBackup, MdRestore, MdKey,
} from 'react-icons/md';
import { PageHeader, Card, ConfirmDialog, SectionTitle } from '../Layout/SharedComponents';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';

const ROLES = ['admin', 'manager', 'operator'];

export default function SettingsPage() {
  const { settings, updateSettings, reloadSettings } = useSettings();
  const { user } = useAuth();
  const [companyForm, setCompanyForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [users, setUsers]   = useState([]);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role: 'operator', status: 'active' });
  const [editingUser, setEditingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);
  const [userSaving,  setUserSaving]  = useState(false);
  const [pwForm, setPwForm] = useState({ oldPw: '', newPw: '', confirmPw: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const { isOpen: isUserOpen, onOpen: onUserOpen, onClose: onUserClose } = useDisclosure();
  const { isOpen: isDelOpen,  onOpen: onDelOpen,  onClose: onDelClose  } = useDisclosure();
  const toast = useToast();

  useEffect(() => {
    setCompanyForm({
      company_name:    settings.company_name    || '',
      company_address: settings.company_address || '',
      company_phone:   settings.company_phone   || '',
      company_email:   settings.company_email   || '',
      currency:        settings.currency        || 'SLE',
      water_unit_price:  settings.water_unit_price  || '',
      sewage_unit_price: settings.sewage_unit_price || '',
    });
    loadUsers();
  }, [settings]);

  const loadUsers = async () => {
    const data = await window.api.getUsers();
    setUsers(data || []);
  };

  const hcc = (f, v) => setCompanyForm(p => ({ ...p, [f]: v }));
  const hcu = (f, v) => setUserForm(p => ({ ...p, [f]: v }));

  const saveCompany = async () => {
    setSaving(true);
    await updateSettings(companyForm);
    setSaving(false);
    toast({ title: 'Company settings saved', status: 'success', duration: 2500 });
  };

  const selectExportDir = async () => {
    const res = await window.api.selectDirectory();
    if (res.success) {
      await updateSettings({ export_directory: res.path });
      toast({ title: 'Export directory updated', status: 'success', duration: 2500 });
    }
  };

  const openAddUser  = () => { setEditingUser(null); setUserForm({ name: '', email: '', password: '', role: 'operator', status: 'active' }); onUserOpen(); };
  const openEditUser = (u) => { setEditingUser(u); setUserForm({ name: u.name, email: u.email, password: '', role: u.role, status: u.status }); onUserOpen(); };

  const saveUser = async () => {
    if (!userForm.name || !userForm.email) {
      toast({ title: 'Name and email are required', status: 'warning', duration: 2000 }); return;
    }
    if (!editingUser && !userForm.password) {
      toast({ title: 'Password is required for new users', status: 'warning', duration: 2000 }); return;
    }
    setUserSaving(true);
    const data = editingUser
      ? { id: editingUser.id, name: userForm.name, email: userForm.email, role: userForm.role, status: userForm.status, ...(userForm.password ? { password: userForm.password } : {}) }
      : { ...userForm };
    const result = editingUser ? await window.api.updateUser(data) : await window.api.createUser(data);
    setUserSaving(false);
    if (result.success) {
      toast({ title: editingUser ? 'User updated' : 'User created', status: 'success', duration: 2500 });
      onUserClose();
      loadUsers();
    } else {
      toast({ title: result.error || 'Failed', status: 'error', duration: 3000 });
    }
  };

  const confirmDeleteUser = (u) => { setDeletingUser(u); onDelOpen(); };
  const deleteUser = async () => {
    await window.api.deleteUser(deletingUser.id);
    toast({ title: 'User deleted', status: 'info', duration: 2000 });
    onDelClose(); loadUsers();
  };

  const changePassword = async () => {
    if (!pwForm.oldPw || !pwForm.newPw) { toast({ title: 'Fill all fields', status: 'warning', duration: 2000 }); return; }
    if (pwForm.newPw !== pwForm.confirmPw) { toast({ title: 'Passwords do not match', status: 'error', duration: 2000 }); return; }
    if (pwForm.newPw.length < 6) { toast({ title: 'Password must be at least 6 characters', status: 'warning', duration: 2000 }); return; }
    setPwSaving(true);
    const result = await window.api.changePassword({ userId: user?.id, oldPw: pwForm.oldPw, newPw: pwForm.newPw });
    setPwSaving(false);
    if (result.success) {
      toast({ title: 'Password changed successfully', status: 'success', duration: 2500 });
      setPwForm({ oldPw: '', newPw: '', confirmPw: '' });
    } else {
      toast({ title: result.error || 'Failed', status: 'error', duration: 3000 });
    }
  };

  const backupDB = async () => {
    const result = await window.api.backupDatabase();
    if (result.success) toast({ title: `Backup saved to: ${result.path}`, status: 'success', duration: 4000 });
    else toast({ title: 'Backup cancelled', status: 'info', duration: 2000 });
  };

  const restoreDB = async () => {
    const result = await window.api.restoreDatabase();
    if (result.success) {
      toast({ title: 'Database restored. Restart the app.', status: 'success', duration: 5000 });
    } else toast({ title: 'Restore cancelled', status: 'info', duration: 2000 });
  };

  return (
    <Box>
      <PageHeader title="Settings" subtitle="Configure company information, users, and system settings" />

      <Tabs colorScheme="blue">
        <TabList mb={5} bg="white" borderRadius="12px" p={1} border="1px solid" borderColor="gray.100" boxShadow="sm">
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdBusiness} mr={2} />Company
          </Tab>
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdPeople} mr={2} />Users
          </Tab>
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdSecurity} mr={2} />Security
          </Tab>
          <Tab fontSize="sm" fontWeight="600" borderRadius="8px" _selected={{ bg: 'blue.600', color: 'white' }}>
            <Icon as={MdBackup} mr={2} />Backup
          </Tab>
        </TabList>

        <TabPanels>
          {/* ── Company ─────────────────────────────────────────────────── */}
          <TabPanel p={0}>
            <Grid templateColumns={{ base: '1fr', lg: '2fr 1fr' }} gap={5}>
              <Card>
                <SectionTitle>Company Information</SectionTitle>
                <VStack spacing={4}>
                  <Grid templateColumns="1fr 1fr" gap={4} w="full">
                    <GridItem colSpan={2}>
                      <FormControl>
                        <FormLabel fontSize="sm">Company Name</FormLabel>
                        <Input value={companyForm.company_name || ''} onChange={e => hcc('company_name', e.target.value)} />
                      </FormControl>
                    </GridItem>
                    <GridItem colSpan={2}>
                      <FormControl>
                        <FormLabel fontSize="sm">Address</FormLabel>
                        <Input value={companyForm.company_address || ''} onChange={e => hcc('company_address', e.target.value)} />
                      </FormControl>
                    </GridItem>
                    <FormControl>
                      <FormLabel fontSize="sm">Phone</FormLabel>
                      <Input value={companyForm.company_phone || ''} onChange={e => hcc('company_phone', e.target.value)} />
                    </FormControl>
                    <FormControl>
                      <FormLabel fontSize="sm">Email</FormLabel>
                      <Input value={companyForm.company_email || ''} onChange={e => hcc('company_email', e.target.value)} />
                    </FormControl>
                  </Grid>

                  <Divider />
                  <SectionTitle>Pricing Defaults</SectionTitle>
                  <Grid templateColumns="1fr 1fr 1fr" gap={4} w="full">
                    <FormControl>
                      <FormLabel fontSize="sm">Currency</FormLabel>
                      <Input value={companyForm.currency || ''} onChange={e => hcc('currency', e.target.value)} placeholder="e.g. SLE" />
                    </FormControl>
                    <FormControl>
                      <FormLabel fontSize="sm">Water Price / Trip</FormLabel>
                      <Input type="number" value={companyForm.water_unit_price || ''} onChange={e => hcc('water_unit_price', e.target.value)} />
                    </FormControl>
                    <FormControl>
                      <FormLabel fontSize="sm">Sewage Price / Trip</FormLabel>
                      <Input type="number" value={companyForm.sewage_unit_price || ''} onChange={e => hcc('sewage_unit_price', e.target.value)} />
                    </FormControl>
                  </Grid>

                  <Button colorScheme="blue" onClick={saveCompany} isLoading={saving} leftIcon={<Icon as={MdSave} />} w="full" size="sm">
                    Save Company Settings
                  </Button>
                </VStack>
              </Card>

              <VStack spacing={4} align="stretch">
                <Card>
                  <SectionTitle>Export Directory</SectionTitle>
                  <Text fontSize="xs" color="gray.500" mb={3}>
                    All delivery documents (DOCX, PDF, CSV) are saved here automatically.
                  </Text>
                  <Box bg="gray.50" borderRadius="8px" p={3} mb={3}>
                    <Text fontSize="xs" fontFamily="mono" color="gray.600" noOfLines={2} wordBreak="break-all">
                      {settings.export_directory || 'Default location'}
                    </Text>
                  </Box>
                  <Button size="sm" variant="outline" leftIcon={<Icon as={MdFolder} />} w="full" onClick={selectExportDir}>
                    Change Directory
                  </Button>
                </Card>

                <Card>
                  <SectionTitle>Current Settings</SectionTitle>
                  <VStack spacing={2} align="stretch">
                    {[
                      ['Company', settings.company_name],
                      ['Currency', settings.currency],
                      ['Water Price', `${settings.currency} ${settings.water_unit_price}/Trip`],
                      ['Sewage Price', `${settings.currency} ${settings.sewage_unit_price}/Trip`],
                    ].map(([label, value]) => (
                      <HStack key={label} justify="space-between" py={1} borderBottom="1px solid" borderColor="gray.50">
                        <Text fontSize="xs" color="gray.500">{label}</Text>
                        <Text fontSize="xs" fontWeight="600" color="gray.700">{value || '—'}</Text>
                      </HStack>
                    ))}
                  </VStack>
                </Card>
              </VStack>
            </Grid>
          </TabPanel>

          {/* ── Users ───────────────────────────────────────────────────── */}
          <TabPanel p={0}>
            <Card p={0}>
              <Flex justify="space-between" align="center" p={5} pb={3}>
                <Text fontWeight="700" fontSize="sm">System Users ({users.length})</Text>
                <Button size="sm" colorScheme="blue" leftIcon={<Icon as={MdAdd} />} onClick={openAddUser}>Add User</Button>
              </Flex>
              <Box overflowX="auto">
                <Table size="sm">
                  <Thead>
                    <Tr>
                      <Th>Name</Th>
                      <Th>Email</Th>
                      <Th>Role</Th>
                      <Th>Status</Th>
                      <Th>Created</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {users.map(u => (
                      <Tr key={u.id} _hover={{ bg: 'gray.50' }}>
                        <Td fontWeight="600" fontSize="sm">{u.name}</Td>
                        <Td fontSize="sm" color="gray.600">{u.email}</Td>
                        <Td>
                          <Badge colorScheme={u.role === 'admin' ? 'red' : u.role === 'manager' ? 'orange' : 'blue'} fontSize="10px">{u.role}</Badge>
                        </Td>
                        <Td>
                          <Badge colorScheme={u.status === 'active' ? 'green' : 'gray'} fontSize="10px">{u.status}</Badge>
                        </Td>
                        <Td fontSize="xs" color="gray.500">{u.created_at?.split('T')[0]}</Td>
                        <Td>
                          <HStack spacing={1}>
                            <Button size="xs" variant="ghost" colorScheme="orange" onClick={() => openEditUser(u)}><Icon as={MdEdit} /></Button>
                            {u.id !== user?.id && (
                              <Button size="xs" variant="ghost" colorScheme="red" onClick={() => confirmDeleteUser(u)}><Icon as={MdDelete} /></Button>
                            )}
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </Card>
          </TabPanel>

          {/* ── Security ────────────────────────────────────────────────── */}
          <TabPanel p={0}>
            <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={5}>
              <Card>
                <SectionTitle>Change Password</SectionTitle>
                <Alert status="info" borderRadius="10px" fontSize="sm" mb={4}>
                  <AlertIcon />
                  You are changing the password for: <strong>&nbsp;{user?.email}</strong>
                </Alert>
                <VStack spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm">Current Password</FormLabel>
                    <Input type="password" value={pwForm.oldPw} onChange={e => setPwForm(p => ({ ...p, oldPw: e.target.value }))} placeholder="••••••••" />
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm">New Password</FormLabel>
                    <Input type="password" value={pwForm.newPw} onChange={e => setPwForm(p => ({ ...p, newPw: e.target.value }))} placeholder="Min. 6 characters" />
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm">Confirm New Password</FormLabel>
                    <Input type="password" value={pwForm.confirmPw} onChange={e => setPwForm(p => ({ ...p, confirmPw: e.target.value }))} placeholder="Repeat new password" />
                  </FormControl>
                  <Button colorScheme="blue" onClick={changePassword} isLoading={pwSaving} leftIcon={<Icon as={MdKey} />} w="full" size="sm">
                    Update Password
                  </Button>
                </VStack>
              </Card>

              <Card>
                <SectionTitle>Session Info</SectionTitle>
                <VStack spacing={3} align="stretch">
                  {[
                    ['Logged in as', user?.name],
                    ['Email', user?.email],
                    ['Role', user?.role],
                  ].map(([label, value]) => (
                    <HStack key={label} justify="space-between" py={2} borderBottom="1px solid" borderColor="gray.50">
                      <Text fontSize="sm" color="gray.500">{label}</Text>
                      <Text fontSize="sm" fontWeight="600" color="gray.700">{value}</Text>
                    </HStack>
                  ))}
                </VStack>
              </Card>
            </Grid>
          </TabPanel>

          {/* ── Backup ──────────────────────────────────────────────────── */}
          <TabPanel p={0}>
            <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={5}>
              <Card>
                <SectionTitle>Backup Database</SectionTitle>
                <Text fontSize="sm" color="gray.500" mb={4}>
                  Creates a copy of your SQLite database. Save it to a safe location such as a USB drive or cloud storage.
                </Text>
                <Alert status="info" borderRadius="10px" fontSize="sm" mb={4}>
                  <AlertIcon />
                  Regular backups protect against data loss.
                </Alert>
                <Button colorScheme="blue" leftIcon={<Icon as={MdBackup} />} onClick={backupDB} w="full">
                  Backup Database
                </Button>
              </Card>

              <Card>
                <SectionTitle>Restore Database</SectionTitle>
                <Text fontSize="sm" color="gray.500" mb={4}>
                  Restore the database from a previous backup file. This will overwrite all current data.
                </Text>
                <Alert status="error" borderRadius="10px" fontSize="sm" mb={4}>
                  <AlertIcon />
                  Warning: Restoring will replace all existing data permanently.
                </Alert>
                <Button colorScheme="red" variant="outline" leftIcon={<Icon as={MdRestore} />} onClick={restoreDB} w="full">
                  Restore from Backup
                </Button>
              </Card>
            </Grid>
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* User Modal */}
      <Modal isOpen={isUserOpen} onClose={onUserClose} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" mx={4}>
          <ModalHeader>{editingUser ? 'Edit User' : 'Add User'}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel fontSize="sm">Full Name</FormLabel>
                <Input value={userForm.name} onChange={e => hcu('name', e.target.value)} />
              </FormControl>
              <FormControl isRequired>
                <FormLabel fontSize="sm">Email Address</FormLabel>
                <Input type="email" value={userForm.email} onChange={e => hcu('email', e.target.value)} />
              </FormControl>
              <FormControl isRequired={!editingUser}>
                <FormLabel fontSize="sm">Password {editingUser ? '(leave blank to keep)' : ''}</FormLabel>
                <Input type="password" value={userForm.password} onChange={e => hcu('password', e.target.value)} placeholder={editingUser ? 'New password (optional)' : 'Password'} />
              </FormControl>
              <Grid templateColumns="1fr 1fr" gap={4} w="full">
                <FormControl>
                  <FormLabel fontSize="sm">Role</FormLabel>
                  <Select value={userForm.role} onChange={e => hcu('role', e.target.value)}>
                    {ROLES.map(r => <option key={r}>{r}</option>)}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Status</FormLabel>
                  <Select value={userForm.status} onChange={e => hcu('status', e.target.value)}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </Select>
                </FormControl>
              </Grid>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" mr={3} onClick={onUserClose} size="sm">Cancel</Button>
            <Button colorScheme="blue" onClick={saveUser} isLoading={userSaving} size="sm">{editingUser ? 'Save Changes' : 'Create User'}</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <ConfirmDialog
        isOpen={isDelOpen} onClose={onDelClose} onConfirm={deleteUser}
        title="Delete User" message={`Delete user ${deletingUser?.name}? They will lose access immediately.`}
      />
    </Box>
  );
}
