import { Card, SimpleGrid, Stack, Switch, Tabs, Text, Title } from '@mantine/core'
import { useState } from 'react'

import classes from './dashboard.module.css'
import { EventLog } from './EventLog'
import { CONTACTS, DEVICES } from './home'
import { TemperatureSlider } from './TemperatureSlider'
import { useEventLog } from './useEventLog'

export default function DashboardPage() {
  const [devices, setDevices] = useState(DEVICES)
  const { events, addEvent, isPaused, setIsPaused } = useEventLog()

  function switchDevice(name: string, isOn: boolean) {
    setDevices((all) => all.map((device) => (device.name === name ? { name, isOn } : device)))
    addEvent(`${name} turned ${isOn ? 'on' : 'off'}`)
  }

  return (
    <Stack gap="xl" maw={760} className={classes.page}>
      <Title order={1}>Dashboard</Title>

      {/* The sections have no names of their own: getByLabel('Temperature') would find the section
          besides the slider. */}
      <Stack component="section" gap="sm">
        <Title order={2} size="h4">
          Devices
        </Title>
        {/* The role is written out, because Safari drops it from a list without markers. */}
        <SimpleGrid
          component="ul"
          role="list"
          aria-label="Devices"
          cols={{ base: 1, xs: 2 }}
          spacing="sm"
          className={classes.list}
        >
          {devices.map(({ name, isOn }) => (
            <Card key={name} component="li" withBorder padding="md">
              <Stack gap="xs">
                <Switch
                  label={name}
                  checked={isOn}
                  onChange={(event) => {
                    // Safari doesn't focus a checkbox on click.
                    event.currentTarget.focus({ preventScroll: true })
                    switchDevice(name, event.currentTarget.checked)
                  }}
                />
                <Text size="sm">{isOn ? 'On' : 'Off'}</Text>
              </Stack>
            </Card>
          ))}
        </SimpleGrid>
      </Stack>

      <Stack component="section" gap="sm">
        <Title order={2} size="h4">
          Temperature
        </Title>
        <TemperatureSlider onSet={(temperature) => addEvent(`Temperature set to ${temperature}`)} />
      </Stack>

      {/* PLAYGROUND-CHALLENGE: the log is in the DOM but hidden while "Contacts" is open, so
          getByRole doesn't find it: trains opening the tab first.
          Page design: usual for tabs. */}
      <Tabs defaultValue="contacts">
        <Tabs.List>
          {/* Safari doesn't focus a button on click. */}
          <Tabs.Tab
            value="contacts"
            onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
          >
            Contacts
          </Tabs.Tab>
          <Tabs.Tab
            value="log"
            onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
          >
            Event log
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="contacts" pt="md">
          <ul role="list" aria-label="Contacts" className={classes.list}>
            {CONTACTS.map(({ name, role, email }) => (
              <li key={name} className={classes.row}>
                <Text fw={600}>{name}</Text>
                <Text size="sm" c="dimmed">
                  {role}
                </Text>
                <Text size="sm">{email}</Text>
              </li>
            ))}
          </ul>
        </Tabs.Panel>

        <Tabs.Panel value="log" pt="md">
          <EventLog events={events} isPaused={isPaused} onPausedChange={setIsPaused} />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  )
}
